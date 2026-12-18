import {
  OrderDeliveryModel,
  OrderStatus,
} from "../../../../domain/models/order-delivery/order-delivery";
import { UpdateOrderDeliveryModel } from "../../../../domain/models/order-delivery/update-order-delivery";
import { UpdateOrderDelivery } from "../../../../domain/usecases/order-delivery/update-order-delivery";
import {
  AccessDeniedError,
  OrderCanceledError,
  OrderFieldChangeDeniedError,
  OrderStatusTransitionError,
} from "../../../../domain/errors";
import { LoadOrderDeliveryByIdRepository } from "../../../protocols/db/order-delivery/load-order-delivery";
import { UpdateOrderDeliveryRepository } from "../../../protocols/db/order-delivery/update-order-delivery";

const STATUS_ONLY_ROLES = ["entregador"];

const PROGRESS_SEQUENCE: OrderStatus[] = ["actived", "delivered", "finished"];

const isProvided = (value: unknown): boolean =>
  value !== undefined && value !== null && value !== "";

export class DbUpdateOrderDelivery implements UpdateOrderDelivery {
  constructor(
    private readonly orderDeliveryRepository: UpdateOrderDeliveryRepository,
    private readonly loadOrderDeliveryByIdRepository: LoadOrderDeliveryByIdRepository,
    private readonly cancelAllowedRoles: string[]
  ) {}

  async update(
    id: number,
    info: UpdateOrderDeliveryModel
  ): Promise<OrderDeliveryModel> {
    const current = await this.loadOrderDeliveryByIdRepository.getOneOrderOfDelivery(
      id,
      info.accountId
    );

    if (current) {
      this.ensureStatusTransitionAllowed(current, info);

      if (info.accountRole && STATUS_ONLY_ROLES.includes(info.accountRole)) {
        this.ensureRestrictedFieldsUnchanged(current, info);
      }

      this.ensureItemizedAmountUnchanged(current, info);
    }

    const orderDeliveryUpdate = await this.orderDeliveryRepository.updateOrder(
      id,
      info
    );
    return orderDeliveryUpdate;
  }

  private ensureStatusTransitionAllowed(
    current: OrderDeliveryModel,
    info: UpdateOrderDeliveryModel
  ): void {
    if (
      info.status === "canceled" &&
      (!info.accountRole || !this.cancelAllowedRoles.includes(info.accountRole))
    ) {
      throw new AccessDeniedError();
    }

    if (current.status === "canceled") {
      throw new OrderCanceledError();
    }

    if (current.status === "finished") {
      throw new OrderStatusTransitionError(current.status);
    }

    if (info.status === "canceled") {
      return;
    }

    if (
      info.status &&
      PROGRESS_SEQUENCE.indexOf(info.status) < PROGRESS_SEQUENCE.indexOf(current.status)
    ) {
      throw new OrderStatusTransitionError(current.status, info.status);
    }
  }

  private ensureRestrictedFieldsUnchanged(
    current: OrderDeliveryModel,
    info: UpdateOrderDeliveryModel
  ): void {
    const amountChanged =
      isProvided(info.amount) && Number(info.amount) !== Number(current.amount);
    const deliverymanChanged =
      isProvided(info.deliverymanId) &&
      Number(info.deliverymanId) !== (current.deliveryman?.id ?? null);

    if (amountChanged || deliverymanChanged) {
      throw new OrderFieldChangeDeniedError();
    }
  }

  private ensureItemizedAmountUnchanged(
    current: OrderDeliveryModel,
    info: UpdateOrderDeliveryModel
  ): void {
    const amountChanged =
      isProvided(info.amount) && Number(info.amount) !== Number(current.amount);

    const quantityChanged =
      isProvided(info.quantity) && String(info.quantity) !== String(current.quantity);

    if (current.items?.length && (amountChanged || quantityChanged)) {
      throw new OrderFieldChangeDeniedError(
        "Não é possível alterar valor ou quantidade de pedido com itens."
      );
    }
  }
}
