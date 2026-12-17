import { OrderStatus, Prisma, PrismaClient } from "@prisma/client";
import { AddOrderDeliveryRepository } from "../../../../data/protocols/db/order-delivery/add-order-delivery";
import { DeleteOrderDeliveryByIdRepository } from "../../../../data/protocols/db/order-delivery/delete-order-delivery";
import {
  LoadOrderDeliveryRankingRepository,
  LoadOrderDeliveryByIdRepository,
  LoadOrderDeliveryRepository,
} from "../../../../data/protocols/db/order-delivery/load-order-delivery";
import {
  DeliveryRankingFilter,
  DeliveryRankingModel,
  DeliveryRankingPaginatedModel,
} from "../../../../domain/models/order-delivery/delivery-ranking";
import { UpdateOrderDeliveryRepository } from "../../../../data/protocols/db/order-delivery/update-order-delivery";
import { OrderDeliveryModel } from "../../../../domain/models/order-delivery/order-delivery";
import { UpdateOrderDeliveryModel } from "../../../../domain/models/order-delivery/update-order-delivery";
import {
  AddOrderDeliveryModel,
  AddOrderItemInput,
} from "../../../../domain/usecases/order-delivery/add-order-delivery";
import { AccountScope } from "../../../../domain/models/store/account-scope";
import { emitDeliveryRealtime } from "../../../../main/realtime/realtime-state";
import {
  getAccountScope,
  orderScopeWhere,
  resolveRootStoreId,
} from "../helpers/store-scope";
import {
  InsufficientStockError,
  InvalidOrderItemsError,
  NotFoundError,
  OrderCanceledError,
  OrderStatusTransitionError,
} from "../../../../domain/errors";
import {
  isPrismaKnownError,
  rethrowDeleteError,
} from "../helpers/prisma-errors";

const RECORD_NOT_FOUND = "P2025";

const ORDER_INCLUDE = {
  unitStore: true,
  deliveryman: true,
  Register: {
    include: {
      client: true,
      address: true,
    },
  },
  items: {
    select: {
      id: true,
      productId: true,
      quantity: true,
      unitPrice: true,
      product: { select: { name: true } },
    },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.OrderDeliveryInclude;

type OrderWithRelations = Prisma.OrderDeliveryGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

const toOrderModel = (order: OrderWithRelations): OrderDeliveryModel => ({
  ...order,
  items: order.items.map(({ product, unitPrice, ...item }) => ({
    ...item,
    productName: product.name,
    unitPrice: Number(unitPrice),
  })),
}) as unknown as OrderDeliveryModel;

const mergeItemsByProduct = (
  items: AddOrderItemInput[],
): AddOrderItemInput[] => {
  const quantityByProduct = new Map<number, number>();
  for (const { productId, quantity } of items) {
    quantityByProduct.set(
      productId,
      (quantityByProduct.get(productId) ?? 0) + quantity,
    );
  }
  return [...quantityByProduct.entries()]
    .sort(([a], [b]) => a - b)
    .map(([productId, quantity]) => ({ productId, quantity }));
};

export class OrderDeliveryMySqlRepository
  implements
    AddOrderDeliveryRepository,
    LoadOrderDeliveryRepository,
    LoadOrderDeliveryByIdRepository,
    LoadOrderDeliveryRankingRepository,
    UpdateOrderDeliveryRepository,
    DeleteOrderDeliveryByIdRepository {
  constructor(private readonly prisma: PrismaClient) {}
  async getAllOrderOfDelivery(
    accountId?: number,
  ): Promise<OrderDeliveryModel[]> {
    const scope = accountId
      ? await getAccountScope(this.prisma, accountId)
      : null;

    const allOrderDelivery = await this.prisma.orderDelivery.findMany({
      where: orderScopeWhere(scope),
      include: ORDER_INCLUDE,
    });

    return allOrderDelivery.map(toOrderModel);
  }

  async addOrderOfDelivery(
    orderOfDelivery: AddOrderDeliveryModel,
  ): Promise<OrderDeliveryModel> {
    const registerExists = await this.prisma.register.findUnique({
      where: { id: Number(orderOfDelivery.registerId) },
      select: { id: true },
    });

    if (!registerExists) {
      throw new Error("Cadastro nao encontrado");
    }

    if (orderOfDelivery.deliverymanId) {
      const deliverymanExists = await this.prisma.deliveryman.findUnique({
        where: { id: Number(orderOfDelivery.deliverymanId) },
        select: { id: true },
      });

      if (!deliverymanExists) {
        throw new Error("Entregador nao encontrado");
      }
    }

    const scope = orderOfDelivery.accountId
      ? await getAccountScope(this.prisma, orderOfDelivery.accountId)
      : null;

    let scopedUnitStoreId: number | null = null;

    if (scope?.unitStoreId) {
      const unitStoreExists = await this.prisma.unitStore.findUnique({
        where: { id: scope.unitStoreId },
        select: { id: true },
      });

      if (!unitStoreExists) {
        throw new Error("Conta vinculada a loja inexistente");
      }

      scopedUnitStoreId = scope.unitStoreId;
    }

    const baseData = {
      registerId: orderOfDelivery.registerId,
      ...(scopedUnitStoreId
        ? {
            unitStoreId: scopedUnitStoreId,
          }
        : {}),
      ...(orderOfDelivery.deliverymanId && {
        deliverymanId: Number(orderOfDelivery.deliverymanId),
      }),
      data: new Date(),
      receivedAt: new Date(),
    };

    const order = orderOfDelivery.items?.length
      ? await this.createItemizedOrder(baseData, orderOfDelivery.items)
      : await this.prisma.orderDelivery.create({
          data: {
            ...baseData,
            amount: Number(orderOfDelivery.amount),
            quantity: orderOfDelivery.quantity,
          },
          include: ORDER_INCLUDE,
        });

    const rootStoreId = order.unitStoreId
      ? await resolveRootStoreId(this.prisma, order.unitStoreId)
      : null;

    emitDeliveryRealtime({
      eventType: "created",
      unitStoreId: order.unitStoreId ?? null,
      rootStoreId,
      orderId: order.id,
    });

    return toOrderModel(order);
  }

  private async createItemizedOrder(
    baseData: Omit<Prisma.OrderDeliveryUncheckedCreateInput, "amount" | "quantity">,
    items: AddOrderItemInput[],
  ): Promise<OrderWithRelations> {
    const merged = mergeItemsByProduct(items);

    return await this.prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: merged.map((item) => item.productId) }, status: true },
        select: { id: true, price: true },
      });

      if (products.length !== merged.length) {
        throw new InvalidOrderItemsError();
      }

      const priceCentsByProduct = new Map(
        products.map(({ id, price }) => [id, Math.round(Number(price) * 100)]),
      );

      let amountCents = 0;
      let totalQuantity = 0;
      for (const { productId, quantity } of merged) {
        const { count } = await tx.product.updateMany({
          where: { id: productId, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });

        if (count === 0) {
          throw new InsufficientStockError(productId);
        }

        amountCents += (priceCentsByProduct.get(productId)) * quantity;
        totalQuantity += quantity;
      }

      return await tx.orderDelivery.create({
        data: {
          ...baseData,
          amount: amountCents / 100,
          quantity: String(totalQuantity),
          items: {
            create: merged.map(({ productId, quantity }) => ({
              productId,
              quantity,
              unitPrice: (priceCentsByProduct.get(productId)) / 100,
            })),
          },
        },
        include: ORDER_INCLUDE,
      });
    });
  }

  private async restoreStock(
    tx: Prisma.TransactionClient,
    orderId: number,
  ): Promise<void> {
    const items = await tx.orderDeliveryItem.findMany({
      where: { orderDeliveryId: orderId },
      select: { productId: true, quantity: true },
      orderBy: { productId: "asc" },
    });

    for (const { productId, quantity } of items) {
      await tx.product.update({
        where: { id: productId },
        data: { stock: { increment: quantity } },
      });
    }
  }

  async getOneOrderOfDelivery(
    id: number,
    accountId?: number,
  ): Promise<OrderDeliveryModel> {
    const scope = accountId
      ? await getAccountScope(this.prisma, accountId)
      : null;

    if (scope?.deliverymanOnly) {
      const scopedOrder = await this.prisma.orderDelivery.findFirst({
        where: { id: Number(id), ...orderScopeWhere(scope) },
        include: ORDER_INCLUDE,
      });

      if (!scopedOrder) {
        throw new NotFoundError();
      }

      return toOrderModel(scopedOrder);
    }

    const orderById = await this.prisma.orderDelivery.findUnique({
      where: { id: Number(id) },
      include: ORDER_INCLUDE,
    });

    if (!orderById) {
      return null as unknown as OrderDeliveryModel;
    }

    if (
      scope &&
      scope.visibleUnitIds.length > 0 &&
      orderById.unitStoreId &&
      !scope.visibleUnitIds.includes(orderById.unitStoreId)
    ) {
      throw new Error("Sem permissao para visualizar entrega dessa loja");
    }

    return toOrderModel(orderById);
  }

  async getDeliverymanRankingByPeriod(
    filter: DeliveryRankingFilter,
  ): Promise<DeliveryRankingPaginatedModel> {
    const scope = filter.accountId
      ? await getAccountScope(this.prisma, filter.accountId)
      : null;

    const statusFilter: OrderStatus[] =
      filter.status === "all" || !filter.status
        ? [OrderStatus.delivered, OrderStatus.finished]
        : [filter.status as OrderStatus];

    const deliveries = await this.prisma.orderDelivery.findMany({
      where: {
        data: {
          gte: filter.startDate,
          lt: filter.endDate,
        },
        status: {
          in: statusFilter,
        },
        ...orderScopeWhere(scope),
      },
      include: {
        deliveryman: true,
        Register: {
          include: {
            client: true,
          },
        },
      },
    });

    const totalsByDeliveryman = new Map<number, DeliveryRankingModel>();

    for (const delivery of deliveries) {
      if (!delivery.deliverymanId || !delivery.deliveryman) {
        continue;
      }

      const deliverymanId = delivery.deliverymanId;
      const current = totalsByDeliveryman.get(deliverymanId);
      const deliverymanName =
        `${delivery.deliveryman.name} ${delivery.deliveryman.lastName}`.trim();

      if (!current) {
        totalsByDeliveryman.set(deliverymanId, {
          deliverymanId,
          deliverymanName,
          totalDeliveries: 1,
        });
        continue;
      }

      current.totalDeliveries += 1;
    }

    const sortedItems = Array.from(totalsByDeliveryman.values()).sort(
      (a, b) =>
        b.totalDeliveries - a.totalDeliveries ||
        a.deliverymanName.localeCompare(b.deliverymanName),
    );

    const totalItems = sortedItems.length;
    const totalDeliveries = sortedItems.reduce(
      (sum, item) => sum + item.totalDeliveries,
      0,
    );
    const totalPages = Math.max(1, Math.ceil(totalItems / filter.pageSize));
    const currentPage = Math.min(filter.page, totalPages);
    const startIndex = (currentPage - 1) * filter.pageSize;
    const items = sortedItems.slice(startIndex, startIndex + filter.pageSize);

    return {
      items,
      page: currentPage,
      pageSize: filter.pageSize,
      totalItems,
      totalPages,
      totalDeliveries,
    };
  }

  async updateOrder(
    id: number,
    info: UpdateOrderDeliveryModel,
  ): Promise<OrderDeliveryModel> {
    const scope = info.accountId
      ? await getAccountScope(this.prisma, info.accountId)
      : null;

    const data = {
      ...(info.amount !== undefined && { amount: Number(info.amount) }),
      ...(info.quantity !== undefined && { quantity: info.quantity }),
      ...(info.status === "finished" && {
        finishedAt: new Date(),
      }),
      ...(info.deliverymanId && {
        deliverymanId: Number(info.deliverymanId),
      }),
      ...(info.status && { status: info.status }),
    };

    const updateOrder =
      info.status === "canceled"
        ? await this.cancelOrder(Number(id), scope)
        : await this.applyUpdate(Number(id), data, scope);

    const rootStoreId = updateOrder.unitStoreId
      ? await resolveRootStoreId(this.prisma, updateOrder.unitStoreId)
      : null;

    emitDeliveryRealtime({
      eventType: "updated",
      unitStoreId: updateOrder.unitStoreId ?? null,
      rootStoreId,
      orderId: updateOrder.id,
    });

    return toOrderModel(updateOrder);
  }

  private async assertOrderInScope(
    id: number,
    scope: AccountScope | null,
    deniedMessage: string,
  ): Promise<void> {
    const existingOrder = await this.prisma.orderDelivery.findUnique({
      where: { id },
      select: { id: true, unitStoreId: true },
    });

    if (!existingOrder) {
      throw new NotFoundError();
    }

    if (
      scope &&
      scope.visibleUnitIds.length > 0 &&
      existingOrder.unitStoreId &&
      !scope.visibleUnitIds.includes(existingOrder.unitStoreId)
    ) {
      throw new Error(deniedMessage);
    }
  }

  private async throwUpdateMiss(
    id: number,
    scope: AccountScope | null,
  ): Promise<never> {
    const current = await this.prisma.orderDelivery.findFirst({
      where: { id, ...orderScopeWhere(scope) },
      select: { status: true },
    });

    throw current?.status === OrderStatus.canceled
      ? new OrderCanceledError()
      : new NotFoundError();
  }

  private async applyUpdate(
    id: number,
    data: Prisma.OrderDeliveryUncheckedUpdateManyInput,
    scope: AccountScope | null,
  ): Promise<OrderWithRelations> {
    const notCanceled = { status: { not: OrderStatus.canceled } };

    if (scope?.deliverymanOnly) {
      const { count } = await this.prisma.orderDelivery.updateMany({
        where: { id, ...orderScopeWhere(scope), ...notCanceled },
        data,
      });

      if (count === 0) {
        return await this.throwUpdateMiss(id, scope);
      }

      const updated = await this.prisma.orderDelivery.findUnique({
        where: { id },
        include: ORDER_INCLUDE,
      });

      if (!updated) {
        throw new NotFoundError();
      }

      return updated;
    }

    await this.assertOrderInScope(
      id,
      scope,
      "Sem permissao para atualizar entrega dessa loja",
    );

    try {
      return await this.prisma.orderDelivery.update({
        where: { id, ...notCanceled },
        data,
        include: ORDER_INCLUDE,
      });
    } catch (error) {
      if (isPrismaKnownError(error) && error.code === RECORD_NOT_FOUND) {
        return await this.throwUpdateMiss(id, null);
      }
      throw error;
    }
  }

  private async cancelOrder(
    id: number,
    scope: AccountScope | null,
  ): Promise<OrderWithRelations> {
    await this.assertOrderInScope(
      id,
      scope,
      "Sem permissao para atualizar entrega dessa loja",
    );

    return await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.orderDelivery.updateMany({
        where: {
          id,
          status: { in: [OrderStatus.actived, OrderStatus.delivered] },
          ...orderScopeWhere(scope),
        },
        data: { status: OrderStatus.canceled },
      });

      if (count === 0) {
        const current = await tx.orderDelivery.findUnique({
          where: { id },
          select: { status: true },
        });

        if (!current) {
          throw new NotFoundError();
        }

        throw current.status === OrderStatus.canceled
          ? new OrderCanceledError()
          : new OrderStatusTransitionError(current.status);
      }

      await this.restoreStock(tx, id);

      return await tx.orderDelivery.findUniqueOrThrow({
        where: { id },
        include: ORDER_INCLUDE,
      });
    });
  }

  async deleteById(id: number, accountId?: number): Promise<string> {
    const existingOrder = await this.prisma.orderDelivery.findUnique({
      where: { id: Number(id) },
      select: {
        id: true,
        unitStoreId: true,
      },
    });

    if (!existingOrder) {
      throw new Error("Pedido nao encontrado");
    }

    if (accountId) {
      const scope = await getAccountScope(this.prisma, accountId);

      if (
        scope &&
        scope.visibleUnitIds.length > 0 &&
        existingOrder.unitStoreId &&
        !scope.visibleUnitIds.includes(existingOrder.unitStoreId)
      ) {
        throw new Error("Sem permissao para deletar entrega dessa loja");
      }
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.orderDelivery.updateMany({
          where: { id: Number(id), status: { not: OrderStatus.canceled } },
          data: { status: OrderStatus.canceled },
        });

        if (count > 0) {
          await this.restoreStock(tx, Number(id));
        }

        await tx.orderDelivery.delete({ where: { id: Number(id) } });
      });
    } catch (error) {
      rethrowDeleteError(error);
    }

    const rootStoreId = existingOrder?.unitStoreId
      ? await resolveRootStoreId(this.prisma, existingOrder.unitStoreId)
      : null;

    emitDeliveryRealtime({
      eventType: "deleted",
      unitStoreId: existingOrder?.unitStoreId ?? null,
      rootStoreId,
      orderId: Number(id),
    });

    return "Deletado com Sucesso";
  }
}
