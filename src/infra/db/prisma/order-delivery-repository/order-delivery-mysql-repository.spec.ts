import { ResourceInUseError } from "../../../../domain/errors/resource-in-use-error";
import { Prisma } from "@prisma/client";
import { NotFoundError } from "../../../../domain/errors/not-found-error";
import {
  InsufficientStockError,
  InvalidOrderItemsError,
  OrderCanceledError,
  OrderStatusTransitionError,
} from "../../../../domain/errors";
import { OrderDeliveryMySqlRepository } from "./order-delivery-mysql-repository";
import { emitDeliveryRealtime } from "../../../../main/realtime/realtime-state";
import {
  getAccountScope,
  resolveRootStoreId,
} from "../helpers/store-scope";

jest.mock("../../../../main/realtime/realtime-state", () => ({
  emitDeliveryRealtime: jest.fn(),
}));

jest.mock("../helpers/store-scope", () => ({
  orderScopeWhere: jest.requireActual("../helpers/store-scope").orderScopeWhere,
  getAccountScope: jest.fn(),
  resolveRootStoreId: jest.fn(),
}));

const mockedEmitDeliveryRealtime = emitDeliveryRealtime as jest.Mock;
const mockedGetAccountScope = getAccountScope as jest.Mock;
const mockedResolveRootStoreId = resolveRootStoreId as jest.Mock;

const FIXED_DATE = new Date("2024-01-01T00:00:00.000Z");

const makeFakeOrder = (overrides: Partial<any> = {}) => ({
  id: 1,
  registerId: 1,
  unitStoreId: 10,
  deliverymanId: null,
  amount: 100,
  quantity: "1",
  data: FIXED_DATE,
  receivedAt: FIXED_DATE,
  finishedAt: null,
  status: "actived",
  unitStore: { id: 10 },
  deliveryman: null,
  Register: { id: 1, client: {}, address: {} },
  items: [],
  ...overrides,
});

const makeFakePrisma = () => {
  const prisma = {
  $transaction: jest.fn(),
  orderDeliveryItem: { findMany: jest.fn().mockResolvedValue([]) },
  product: {
    update: jest.fn(),
    findMany: jest.fn().mockResolvedValue([]),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  },
  orderDelivery: {
    findMany: jest.fn().mockResolvedValue([makeFakeOrder()]),
    create: jest.fn().mockResolvedValue(makeFakeOrder()),
    findUnique: jest.fn().mockResolvedValue(makeFakeOrder()),
    findUniqueOrThrow: jest.fn().mockResolvedValue(makeFakeOrder()),
    findFirst: jest.fn().mockResolvedValue(makeFakeOrder()),
    update: jest.fn().mockResolvedValue(makeFakeOrder()),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    delete: jest.fn().mockResolvedValue({}),
  },
  register: {
    findUnique: jest.fn().mockResolvedValue({ id: 1 }),
  },
  deliveryman: {
    findUnique: jest.fn().mockResolvedValue({ id: 1 }),
  },
  unitStore: {
    findUnique: jest.fn().mockResolvedValue({ id: 10 }),
  },
  };
  prisma.$transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
    callback(prisma),
  );
  return prisma;
};

type FakePrisma = ReturnType<typeof makeFakePrisma>;

const makeSut = (): {
  sut: OrderDeliveryMySqlRepository;
  prisma: FakePrisma;
} => {
  const prisma = makeFakePrisma();
  const sut = new OrderDeliveryMySqlRepository(prisma as any);
  return { sut, prisma };
};

const entregadorScope = (deliverymanId: number | null) => ({
  accountId: 5,
  role: "branch",
  unitStoreId: 10,
  rootStoreId: 10,
  visibleUnitIds: [10],
  deliverymanOnly: true,
  deliverymanId,
});

describe("OrderDelivery MySql Repository", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGetAccountScope.mockResolvedValue(null);
    mockedResolveRootStoreId.mockResolvedValue(99);
  });

  describe("getAllOrderOfDelivery()", () => {
    test("Should call prisma.orderDelivery.findMany with undefined where when no accountId is given", async () => {
      const { sut, prisma } = makeSut();
      await sut.getAllOrderOfDelivery();
      expect(mockedGetAccountScope).not.toHaveBeenCalled();
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith({
        where: undefined,
        include: {
          unitStore: true,
          deliveryman: true,
          Register: { include: { client: true, address: true } },
          items: expect.any(Object),
        },
      });
    });

    test("Should call getAccountScope and filter by visibleUnitIds when accountId is given and scope has visible units", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({
        visibleUnitIds: [10, 20],
      });
      await sut.getAllOrderOfDelivery(5);
      expect(mockedGetAccountScope).toHaveBeenCalledWith(prisma, 5);
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { unitStoreId: { in: [10, 20] } },
        }),
      );
    });

    test("Should use undefined where when scope has no visible units", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [] });
      await sut.getAllOrderOfDelivery(5);
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined }),
      );
    });

    test("Should use undefined where when scope is null", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(null);
      await sut.getAllOrderOfDelivery(5);
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined }),
      );
    });

    test("Should filter by the linked deliveryman for an entregador scope", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(8));
      await sut.getAllOrderOfDelivery(5);
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { deliverymanId: 8 } }),
      );
    });

    test("Should match no order for an entregador without linked deliveryman", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(null));
      await sut.getAllOrderOfDelivery(5);
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { deliverymanId: -1 } }),
      );
    });

    test("Should return a list of orders on success", async () => {
      const { sut } = makeSut();
      const orders = await sut.getAllOrderOfDelivery();
      expect(orders).toEqual([makeFakeOrder()]);
    });

    test("Should throw if prisma.orderDelivery.findMany throws", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockRejectedValueOnce(new Error());
      await expect(sut.getAllOrderOfDelivery()).rejects.toThrow();
    });
  });

  describe("addOrderOfDelivery()", () => {
    const makeFakeAddOrder = () => ({
      registerId: 1,
      quantity: "1",
      amount: 100,
      data: new Date(),
    });

    test("Should throw if register does not exist", async () => {
      const { sut, prisma } = makeSut();
      prisma.register.findUnique.mockResolvedValueOnce(null);
      await expect(sut.addOrderOfDelivery(makeFakeAddOrder())).rejects.toThrow(
        "Cadastro nao encontrado",
      );
    });

    test("Should call prisma.register.findUnique with correct id", async () => {
      const { sut, prisma } = makeSut();
      await sut.addOrderOfDelivery(makeFakeAddOrder());
      expect(prisma.register.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { id: true },
      });
    });

    test("Should throw if deliverymanId is given but deliveryman does not exist", async () => {
      const { sut, prisma } = makeSut();
      prisma.deliveryman.findUnique.mockResolvedValueOnce(null);
      await expect(
        sut.addOrderOfDelivery({ ...makeFakeAddOrder(), deliverymanId: 7 }),
      ).rejects.toThrow("Entregador nao encontrado");
    });

    test("Should not check deliveryman when deliverymanId is not given", async () => {
      const { sut, prisma } = makeSut();
      await sut.addOrderOfDelivery(makeFakeAddOrder());
      expect(prisma.deliveryman.findUnique).not.toHaveBeenCalled();
    });

    test("Should not resolve scope when accountId is not given", async () => {
      const { sut } = makeSut();
      await sut.addOrderOfDelivery(makeFakeAddOrder());
      expect(mockedGetAccountScope).not.toHaveBeenCalled();
    });

    test("Should throw if scope has unitStoreId but unitStore does not exist", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ unitStoreId: 10 });
      prisma.unitStore.findUnique.mockResolvedValueOnce(null);
      await expect(
        sut.addOrderOfDelivery({ ...makeFakeAddOrder(), accountId: 3 }),
      ).rejects.toThrow("Conta vinculada a loja inexistente");
    });

    test("Should create the order with scoped unitStoreId and deliverymanId when provided", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ unitStoreId: 10 });
      await sut.addOrderOfDelivery({
        ...makeFakeAddOrder(),
        accountId: 3,
        deliverymanId: 7,
      });
      const callArg = prisma.orderDelivery.create.mock.calls[0][0];
      expect(callArg.data.unitStoreId).toBe(10);
      expect(callArg.data.deliverymanId).toBe(7);
    });

    test("Should create the order without unitStoreId when scope has no unitStoreId", async () => {
      const { sut, prisma } = makeSut();
      await sut.addOrderOfDelivery(makeFakeAddOrder());
      const callArg = prisma.orderDelivery.create.mock.calls[0][0];
      expect(callArg.data.unitStoreId).toBeUndefined();
      expect(callArg.data.deliverymanId).toBeUndefined();
    });

    test("Should resolve rootStoreId and emit realtime event when order has unitStoreId", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.create.mockResolvedValueOnce(
        makeFakeOrder({ unitStoreId: 10 }),
      );
      await sut.addOrderOfDelivery(makeFakeAddOrder());
      expect(mockedResolveRootStoreId).toHaveBeenCalledWith(prisma, 10);
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith({
        eventType: "created",
        unitStoreId: 10,
        rootStoreId: 99,
        orderId: 1,
      });
    });

    test("Should not resolve rootStoreId and emit with null values when order has no unitStoreId", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.create.mockResolvedValueOnce(
        makeFakeOrder({ unitStoreId: null }),
      );
      await sut.addOrderOfDelivery(makeFakeAddOrder());
      expect(mockedResolveRootStoreId).not.toHaveBeenCalled();
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith(
        expect.objectContaining({ unitStoreId: null, rootStoreId: null }),
      );
    });

    test("Should return the created order", async () => {
      const { sut } = makeSut();
      const order = await sut.addOrderOfDelivery(makeFakeAddOrder());
      expect(order).toEqual(makeFakeOrder());
    });

    test("Should throw if prisma.orderDelivery.create throws", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.create.mockRejectedValueOnce(new Error());
      await expect(
        sut.addOrderOfDelivery(makeFakeAddOrder()),
      ).rejects.toThrow();
    });
  });

  describe("addOrderOfDelivery() with items", () => {
    const makeItemsOrder = (items: Array<{ productId: number; quantity: number }>) => ({
      registerId: 1,
      items,
    });

    const mockProducts = (
      prisma: FakePrisma,
      products: Array<{ id: number; price: number | string }>,
    ): void => {
      prisma.product.findMany.mockResolvedValueOnce(products);
    };

    test("Should create the order in a transaction with computed amount, quantity and items", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [
        { id: 1, price: 10 },
        { id: 2, price: "2.5" },
      ]);
      await sut.addOrderOfDelivery(
        makeItemsOrder([
          { productId: 2, quantity: 4 },
          { productId: 1, quantity: 3 },
        ]),
      );
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      const arg = prisma.orderDelivery.create.mock.calls[0][0];
      expect(arg.data.amount).toBe(40);
      expect(arg.data.quantity).toBe("7");
      expect(arg.data.items).toEqual({
        create: [
          { productId: 1, quantity: 3, unitPrice: 10 },
          { productId: 2, quantity: 4, unitPrice: 2.5 },
        ],
      });
      expect(arg.data.registerId).toBe(1);
      expect(arg.include).toBeDefined();
    });

    test("Should not use the legacy create path with amount/quantity from the input when items are given", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [{ id: 1, price: 5 }]);
      await sut.addOrderOfDelivery({
        ...makeItemsOrder([{ productId: 1, quantity: 2 }]),
        amount: 999,
        quantity: "999",
      });
      const arg = prisma.orderDelivery.create.mock.calls[0][0];
      expect(arg.data.amount).toBe(10);
      expect(arg.data.quantity).toBe("2");
    });

    test("Should avoid floating point errors computing amount (10.10 x 3)", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [{ id: 1, price: 10.1 }]);
      await sut.addOrderOfDelivery(makeItemsOrder([{ productId: 1, quantity: 3 }]));
      const arg = prisma.orderDelivery.create.mock.calls[0][0];
      expect(arg.data.amount).toBe(30.3);
      expect(arg.data.items.create[0].unitPrice).toBe(10.1);
    });

    test("Should sum several decimal prices exactly", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [
        { id: 1, price: 0.1 },
        { id: 2, price: 0.2 },
      ]);
      await sut.addOrderOfDelivery(
        makeItemsOrder([
          { productId: 1, quantity: 1 },
          { productId: 2, quantity: 1 },
        ]),
      );
      expect(prisma.orderDelivery.create.mock.calls[0][0].data.amount).toBe(0.3);
    });

    test("Should merge duplicated productIds into a single item and a single stock decrement", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [{ id: 1, price: 4 }]);
      await sut.addOrderOfDelivery(
        makeItemsOrder([
          { productId: 1, quantity: 2 },
          { productId: 1, quantity: 3 },
        ]),
      );
      expect(prisma.product.findMany).toHaveBeenCalledWith({
        where: { id: { in: [1] }, status: true },
        select: { id: true, price: true },
      });
      expect(prisma.product.updateMany).toHaveBeenCalledTimes(1);
      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: 1, stock: { gte: 5 } },
        data: { stock: { decrement: 5 } },
      });
      const arg = prisma.orderDelivery.create.mock.calls[0][0];
      expect(arg.data.items.create).toEqual([
        { productId: 1, quantity: 5, unitPrice: 4 },
      ]);
      expect(arg.data.quantity).toBe("5");
      expect(arg.data.amount).toBe(20);
    });

    test("Should decrement stock in ascending productId order regardless of input order", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [
        { id: 1, price: 1 },
        { id: 5, price: 1 },
        { id: 9, price: 1 },
      ]);
      await sut.addOrderOfDelivery(
        makeItemsOrder([
          { productId: 9, quantity: 1 },
          { productId: 1, quantity: 1 },
          { productId: 5, quantity: 1 },
        ]),
      );
      const ids = prisma.product.updateMany.mock.calls.map(
        (call: any[]) => call[0].where.id,
      );
      expect(ids).toEqual([1, 5, 9]);
    });

    test("Should throw InvalidOrderItemsError if a product does not exist or is inactive", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [{ id: 1, price: 1 }]);
      await expect(
        sut.addOrderOfDelivery(
          makeItemsOrder([
            { productId: 1, quantity: 1 },
            { productId: 2, quantity: 1 },
          ]),
        ),
      ).rejects.toBeInstanceOf(InvalidOrderItemsError);
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
      expect(prisma.orderDelivery.create).not.toHaveBeenCalled();
      expect(mockedEmitDeliveryRealtime).not.toHaveBeenCalled();
    });

    test("Should throw InsufficientStockError and not create the order when stock is not enough", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [
        { id: 1, price: 1 },
        { id: 2, price: 1 },
      ]);
      prisma.product.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 });
      const promise = sut.addOrderOfDelivery(
        makeItemsOrder([
          { productId: 1, quantity: 1 },
          { productId: 2, quantity: 1 },
        ]),
      );
      await expect(promise).rejects.toBeInstanceOf(InsufficientStockError);
      await expect(promise).rejects.toMatchObject({ productId: 2 });
      expect(prisma.orderDelivery.create).not.toHaveBeenCalled();
      expect(mockedEmitDeliveryRealtime).not.toHaveBeenCalled();
    });

    test("Should emit the created realtime event after an itemized creation", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [{ id: 1, price: 1 }]);
      await sut.addOrderOfDelivery(makeItemsOrder([{ productId: 1, quantity: 1 }]));
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith({
        eventType: "created",
        unitStoreId: 10,
        rootStoreId: 99,
        orderId: 1,
      });
    });

    test("Should map items with productName and unitPrice as number in the returned order", async () => {
      const { sut, prisma } = makeSut();
      mockProducts(prisma, [{ id: 1, price: 1 }]);
      prisma.orderDelivery.create.mockResolvedValueOnce(
        makeFakeOrder({
          items: [
            {
              id: 3,
              productId: 1,
              quantity: 2,
              unitPrice: "10.10",
              product: { name: "any_product" },
            },
          ],
        }),
      );
      const order = await sut.addOrderOfDelivery(
        makeItemsOrder([{ productId: 1, quantity: 2 }]),
      );
      expect(order.items).toEqual([
        { id: 3, productId: 1, quantity: 2, unitPrice: 10.1, productName: "any_product" },
      ]);
    });

    test("Should use the legacy path when items is an empty list", async () => {
      const { sut, prisma } = makeSut();
      await sut.addOrderOfDelivery({
        registerId: 1,
        amount: 50,
        quantity: "2",
        items: [],
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.orderDelivery.create.mock.calls[0][0].data.amount).toBe(50);
    });

    test("Should keep the scoped unitStoreId in the itemized creation", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ unitStoreId: 10, visibleUnitIds: [10] });
      mockProducts(prisma, [{ id: 1, price: 1 }]);
      await sut.addOrderOfDelivery({
        ...makeItemsOrder([{ productId: 1, quantity: 1 }]),
        accountId: 3,
      });
      expect(prisma.orderDelivery.create.mock.calls[0][0].data.unitStoreId).toBe(10);
    });
  });

  describe("getOneOrderOfDelivery() item mapping", () => {
    test("Should map items to the model with unitPrice as number and productName", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(
        makeFakeOrder({
          items: [
            { id: 1, productId: 4, quantity: 3, unitPrice: "7.50", product: { name: "p1" } },
            { id: 2, productId: 5, quantity: 1, unitPrice: 2, product: { name: "p2" } },
          ],
        }),
      );
      const order = await sut.getOneOrderOfDelivery(1);
      expect(order.items).toEqual([
        { id: 1, productId: 4, quantity: 3, unitPrice: 7.5, productName: "p1" },
        { id: 2, productId: 5, quantity: 1, unitPrice: 2, productName: "p2" },
      ]);
      expect(typeof order.items[0].unitPrice).toBe("number");
    });

    test("Should map items in the list endpoint too", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([
        makeFakeOrder({
          items: [{ id: 1, productId: 4, quantity: 3, unitPrice: "1.25", product: { name: "p1" } }],
        }),
      ]);
      const orders = await sut.getAllOrderOfDelivery();
      expect(orders[0].items[0]).toEqual({
        id: 1, productId: 4, quantity: 3, unitPrice: 1.25, productName: "p1",
      });
    });

    test("Should request items ordered by id with product name", async () => {
      const { sut, prisma } = makeSut();
      await sut.getOneOrderOfDelivery(1);
      const include = prisma.orderDelivery.findUnique.mock.calls[0][0].include;
      expect(include.items).toEqual({
        select: {
          id: true,
          productId: true,
          quantity: true,
          unitPrice: true,
          product: { select: { name: true } },
        },
        orderBy: { id: "asc" },
      });
    });
  });

  describe("getOneOrderOfDelivery()", () => {
    test("Should call prisma.orderDelivery.findUnique with correct params", async () => {
      const { sut, prisma } = makeSut();
      await sut.getOneOrderOfDelivery(1);
      expect(prisma.orderDelivery.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: {
          unitStore: true,
          deliveryman: true,
          Register: { include: { client: true, address: true } },
          items: expect.any(Object),
        },
      });
    });

    test("Should return null if order is not found", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(null);
      const order = await sut.getOneOrderOfDelivery(1);
      expect(order).toBeNull();
    });

    test("Should not check scope when accountId is not given", async () => {
      const { sut } = makeSut();
      await sut.getOneOrderOfDelivery(1);
      expect(mockedGetAccountScope).not.toHaveBeenCalled();
    });

    test("Should throw if accountId is given and order's unit is not visible in scope", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(
        makeFakeOrder({ unitStoreId: 50 }),
      );
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10] });
      await expect(sut.getOneOrderOfDelivery(1, 3)).rejects.toThrow(
        "Sem permissao para visualizar entrega dessa loja",
      );
    });

    test("Should return the order when accountId is given and scope allows it", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(
        makeFakeOrder({ unitStoreId: 10 }),
      );
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10] });
      const order = await sut.getOneOrderOfDelivery(1, 3);
      expect(order).toEqual(makeFakeOrder({ unitStoreId: 10 }));
    });

    test("Should return the order when scope is null", async () => {
      const { sut } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(null);
      const order = await sut.getOneOrderOfDelivery(1, 3);
      expect(order).toEqual(makeFakeOrder());
    });

    test("Should return the order when scope has no visible units", async () => {
      const { sut } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [] });
      const order = await sut.getOneOrderOfDelivery(1, 3);
      expect(order).toEqual(makeFakeOrder());
    });

    test("Should find the order through the deliveryman scope for an entregador", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(8));
      const order = await sut.getOneOrderOfDelivery(1, 5);
      expect(prisma.orderDelivery.findFirst).toHaveBeenCalledWith({
        where: { id: 1, deliverymanId: 8 },
        include: {
          unitStore: true,
          deliveryman: true,
          Register: { include: { client: true, address: true } },
          items: expect.any(Object),
        },
      });
      expect(prisma.orderDelivery.findUnique).not.toHaveBeenCalled();
      expect(order).toEqual(makeFakeOrder());
    });

    test("Should throw NotFoundError for an entregador when the order is outside the scope or missing", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(8));
      prisma.orderDelivery.findFirst.mockResolvedValueOnce(null);
      await expect(sut.getOneOrderOfDelivery(1, 5)).rejects.toThrow(NotFoundError);
    });

    test("Should throw NotFoundError for an entregador without linked deliveryman", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(null));
      prisma.orderDelivery.findFirst.mockResolvedValueOnce(null);
      await expect(sut.getOneOrderOfDelivery(1, 5)).rejects.toThrow(NotFoundError);
      expect(prisma.orderDelivery.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 1, deliverymanId: -1 } }),
      );
    });

    test("Should keep returning null for other roles when the order does not exist", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10] });
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(null);
      expect(await sut.getOneOrderOfDelivery(1, 3)).toBeNull();
    });

    test("Should throw if prisma.orderDelivery.findUnique throws", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockRejectedValueOnce(new Error());
      await expect(sut.getOneOrderOfDelivery(1)).rejects.toThrow();
    });
  });

  describe("getDeliverymanRankingByPeriod()", () => {
    const makeFilter = (overrides: Partial<any> = {}) => ({
      startDate: new Date("2024-01-01"),
      endDate: new Date("2024-01-31"),
      page: 1,
      pageSize: 10,
      ...overrides,
    });

    test("Should not resolve scope when accountId is not given", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([]);
      await sut.getDeliverymanRankingByPeriod(makeFilter());
      expect(mockedGetAccountScope).not.toHaveBeenCalled();
    });

    test("Should use delivered/finished status when status is 'all' or not given", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([]);
      await sut.getDeliverymanRankingByPeriod(makeFilter());
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ["delivered", "finished"] },
          }),
        }),
      );
    });

    test("Should use given status when a specific one is provided", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([]);
      await sut.getDeliverymanRankingByPeriod(makeFilter({ status: "finished" }));
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: { in: ["finished"] } }),
        }),
      );
    });

    test("Should filter by visibleUnitIds when scope has visible units", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10, 20] });
      prisma.orderDelivery.findMany.mockResolvedValueOnce([]);
      await sut.getDeliverymanRankingByPeriod(makeFilter({ accountId: 1 }));
      expect(prisma.orderDelivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            unitStoreId: { in: [10, 20] },
          }),
        }),
      );
    });

    test("Should not filter by unitStoreId when scope has no visible units", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [] });
      prisma.orderDelivery.findMany.mockResolvedValueOnce([]);
      await sut.getDeliverymanRankingByPeriod(makeFilter({ accountId: 1 }));
      const callArg = prisma.orderDelivery.findMany.mock.calls[0][0];
      expect(callArg.where.unitStoreId).toBeUndefined();
    });

    test("Should skip deliveries without deliverymanId or deliveryman", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([
        { deliverymanId: null, deliveryman: null },
        { deliverymanId: 1, deliveryman: null },
      ]);
      const result = await sut.getDeliverymanRankingByPeriod(makeFilter());
      expect(result.items).toEqual([]);
      expect(result.totalItems).toBe(0);
    });

    test("Should aggregate totals per deliveryman, sort by totalDeliveries desc and name, and paginate", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([
        { deliverymanId: 1, deliveryman: { name: "Bob", lastName: "B" } },
        { deliverymanId: 2, deliveryman: { name: "Alice", lastName: "A" } },
        { deliverymanId: 2, deliveryman: { name: "Alice", lastName: "A" } },
      ]);
      const result = await sut.getDeliverymanRankingByPeriod(makeFilter());
      expect(result.items).toEqual([
        { deliverymanId: 2, deliverymanName: "Alice A", totalDeliveries: 2 },
        { deliverymanId: 1, deliverymanName: "Bob B", totalDeliveries: 1 },
      ]);
      expect(result.totalItems).toBe(2);
      expect(result.totalDeliveries).toBe(3);
      expect(result.totalPages).toBe(1);
      expect(result.page).toBe(1);
    });

    test("Should sort alphabetically by deliverymanName when totalDeliveries are equal", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([
        { deliverymanId: 2, deliveryman: { name: "Zed", lastName: "" } },
        { deliverymanId: 1, deliveryman: { name: "Anna", lastName: "" } },
      ]);
      const result = await sut.getDeliverymanRankingByPeriod(makeFilter());
      expect(result.items.map((i) => i.deliverymanName)).toEqual([
        "Anna",
        "Zed",
      ]);
    });

    test("Should clamp currentPage to totalPages when requested page is beyond range", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([
        { deliverymanId: 1, deliveryman: { name: "A", lastName: "" } },
      ]);
      const result = await sut.getDeliverymanRankingByPeriod(
        makeFilter({ page: 5, pageSize: 10 }),
      );
      expect(result.page).toBe(1);
      expect(result.totalPages).toBe(1);
    });

    test("Should slice items according to page and pageSize", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockResolvedValueOnce([
        { deliverymanId: 1, deliveryman: { name: "A", lastName: "" } },
        { deliverymanId: 2, deliveryman: { name: "B", lastName: "" } },
        { deliverymanId: 3, deliveryman: { name: "C", lastName: "" } },
      ]);
      const result = await sut.getDeliverymanRankingByPeriod(
        makeFilter({ page: 2, pageSize: 2 }),
      );
      expect(result.items.length).toBe(1);
      expect(result.totalPages).toBe(2);
    });

    test("Should throw if prisma.orderDelivery.findMany throws", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findMany.mockRejectedValueOnce(new Error());
      await expect(
        sut.getDeliverymanRankingByPeriod(makeFilter()),
      ).rejects.toThrow();
    });
  });

  describe("updateOrder()", () => {
    const makeFakeUpdateInfo = (overrides: Partial<any> = {}) => ({
      quantity: "2",
      amount: 200,
      ...overrides,
    });

    test("Should throw if order does not exist", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(null);
      await expect(
        sut.updateOrder(1, makeFakeUpdateInfo()),
      ).rejects.toThrow(NotFoundError);
    });

    test("Should not check scope when info.accountId is not given", async () => {
      const { sut } = makeSut();
      await sut.updateOrder(1, makeFakeUpdateInfo());
      expect(mockedGetAccountScope).not.toHaveBeenCalled();
    });

    test("Should throw if info.accountId is given and existing order's unit is not visible in scope", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce({
        id: 1,
        unitStoreId: 50,
      });
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10] });
      await expect(
        sut.updateOrder(1, makeFakeUpdateInfo({ accountId: 3 })),
      ).rejects.toThrow("Sem permissao para atualizar entrega dessa loja");
    });

    test("Should proceed when scope allows the unit", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce({
        id: 1,
        unitStoreId: 10,
      });
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10] });
      const order = await sut.updateOrder(1, makeFakeUpdateInfo({ accountId: 3 }));
      expect(order).toEqual(makeFakeOrder());
    });

    test("Should throw NotFoundError when the conditional update matches no order for an entregador", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(8));
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        sut.updateOrder(1, makeFakeUpdateInfo({ accountId: 5 })),
      ).rejects.toThrow(NotFoundError);
      expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith({
        where: { id: 1, deliverymanId: 8, status: { not: "canceled" } },
        data: { amount: 200, quantity: "2" },
      });
      expect(prisma.orderDelivery.update).not.toHaveBeenCalled();
      expect(mockedEmitDeliveryRealtime).not.toHaveBeenCalled();
    });

    test("Should throw NotFoundError for an entregador without linked deliveryman", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(null));
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        sut.updateOrder(1, makeFakeUpdateInfo({ accountId: 5 })),
      ).rejects.toThrow(NotFoundError);
      expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 1, deliverymanId: -1, status: { not: "canceled" } } }),
      );
    });

    test("Should update through updateMany, reload the order and emit realtime for an entregador", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(8));
      const order = await sut.updateOrder(1, makeFakeUpdateInfo({ accountId: 5 }));
      expect(prisma.orderDelivery.update).not.toHaveBeenCalled();
      expect(prisma.orderDelivery.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: {
          unitStore: true,
          deliveryman: true,
          Register: { include: { client: true, address: true } },
          items: expect.any(Object),
        },
      });
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "updated" }),
      );
      expect(order).toEqual(makeFakeOrder());
    });

    test("Should throw NotFoundError when the order disappears after the conditional update", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(8));
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(null);
      await expect(
        sut.updateOrder(1, makeFakeUpdateInfo({ accountId: 5 })),
      ).rejects.toThrow(NotFoundError);
    });

    test("Should include finishedAt when status is finished", async () => {
      const { sut, prisma } = makeSut();
      await sut.updateOrder(1, makeFakeUpdateInfo({ status: "finished" }));
      const callArg = prisma.orderDelivery.update.mock.calls[0][0];
      expect(callArg.data.finishedAt).toBeInstanceOf(Date);
      expect(callArg.data.status).toBe("finished");
    });

    test("Should include deliverymanId when given", async () => {
      const { sut, prisma } = makeSut();
      await sut.updateOrder(1, makeFakeUpdateInfo({ deliverymanId: 7 }));
      const callArg = prisma.orderDelivery.update.mock.calls[0][0];
      expect(callArg.data.deliverymanId).toBe(7);
    });

    test("Should not include finishedAt, status or deliverymanId when not given", async () => {
      const { sut, prisma } = makeSut();
      await sut.updateOrder(1, makeFakeUpdateInfo());
      const callArg = prisma.orderDelivery.update.mock.calls[0][0];
      expect(callArg.data.finishedAt).toBeUndefined();
      expect(callArg.data.status).toBeUndefined();
      expect(callArg.data.deliverymanId).toBeUndefined();
    });

    test("Should resolve rootStoreId and emit realtime event when updated order has unitStoreId", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.update.mockResolvedValueOnce(
        makeFakeOrder({ unitStoreId: 10 }),
      );
      await sut.updateOrder(1, makeFakeUpdateInfo());
      expect(mockedResolveRootStoreId).toHaveBeenCalledWith(prisma, 10);
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith({
        eventType: "updated",
        unitStoreId: 10,
        rootStoreId: 99,
        orderId: 1,
      });
    });

    test("Should emit realtime event with null values when updated order has no unitStoreId", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.update.mockResolvedValueOnce(
        makeFakeOrder({ unitStoreId: null }),
      );
      await sut.updateOrder(1, makeFakeUpdateInfo());
      expect(mockedResolveRootStoreId).not.toHaveBeenCalled();
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith(
        expect.objectContaining({ unitStoreId: null, rootStoreId: null }),
      );
    });

    test("Should throw if prisma.orderDelivery.update throws", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.update.mockRejectedValueOnce(new Error());
      await expect(
        sut.updateOrder(1, makeFakeUpdateInfo()),
      ).rejects.toThrow();
    });
  });

  describe("updateOrder() cancellation", () => {
    const cancelInfo = (extra: Record<string, unknown> = {}) => ({
      status: "canceled" as const,
      ...extra,
    });

    test("Should cancel conditionally on actived/delivered, restore stock in productId order and return the order", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDeliveryItem.findMany.mockResolvedValueOnce([
        { productId: 2, quantity: 3 },
        { productId: 7, quantity: 1 },
      ]);
      prisma.orderDelivery.findUniqueOrThrow.mockResolvedValueOnce(
        makeFakeOrder({ status: "canceled" }),
      );
      const order = await sut.updateOrder(1, cancelInfo());
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith({
        where: { id: 1, status: { in: ["actived", "delivered"] } },
        data: { status: "canceled" },
      });
      expect(prisma.orderDeliveryItem.findMany).toHaveBeenCalledWith({
        where: { orderDeliveryId: 1 },
        select: { productId: true, quantity: true },
        orderBy: { productId: "asc" },
      });
      expect(prisma.product.update.mock.calls).toEqual([
        [{ where: { id: 2 }, data: { stock: { increment: 3 } } }],
        [{ where: { id: 7 }, data: { stock: { increment: 1 } } }],
      ]);
      expect(prisma.orderDelivery.update).not.toHaveBeenCalled();
      expect(order.status).toBe("canceled");
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "updated", orderId: 1 }),
      );
    });

    test("Should write only the status and include the account scope in the cancel where", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce({
        ...entregadorScope(8),
        deliverymanOnly: false,
        visibleUnitIds: [10],
      });
      prisma.orderDelivery.findUniqueOrThrow.mockResolvedValueOnce(
        makeFakeOrder({ status: "canceled" }),
      );
      await sut.updateOrder(1, cancelInfo({ accountId: 3, amount: 5, quantity: "9" }));
      expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith({
        where: {
          id: 1,
          status: { in: ["actived", "delivered"] },
          unitStoreId: { in: [10] },
        },
        data: { status: "canceled" },
      });
    });

    test("Should cancel an order without items without touching stock", async () => {
      const { sut, prisma } = makeSut();
      await sut.updateOrder(1, cancelInfo());
      expect(prisma.product.update).not.toHaveBeenCalled();
    });

    test("Should check the order exists and is in scope before canceling", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(null);
      await expect(sut.updateOrder(1, cancelInfo())).rejects.toBeInstanceOf(NotFoundError);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    test("Should throw when the order unit is not visible in the scope", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce({ id: 1, unitStoreId: 50 });
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10] });
      await expect(sut.updateOrder(1, cancelInfo({ accountId: 3 }))).rejects.toThrow(
        "Sem permissao para atualizar entrega dessa loja",
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    test("Should throw NotFoundError when the order vanished between the check and the update", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.orderDelivery.findUnique
        .mockResolvedValueOnce({ id: 1, unitStoreId: 10 })
        .mockResolvedValueOnce(null);
      await expect(sut.updateOrder(1, cancelInfo())).rejects.toBeInstanceOf(NotFoundError);
      expect(prisma.product.update).not.toHaveBeenCalled();
    });

    test("Should throw OrderCanceledError when the order is already canceled", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.orderDelivery.findUnique
        .mockResolvedValueOnce({ id: 1, unitStoreId: 10 })
        .mockResolvedValueOnce({ status: "canceled" });
      await expect(sut.updateOrder(1, cancelInfo())).rejects.toBeInstanceOf(OrderCanceledError);
      expect(prisma.product.update).not.toHaveBeenCalled();
      expect(mockedEmitDeliveryRealtime).not.toHaveBeenCalled();
    });

    test("Should throw OrderStatusTransitionError when the order is finished", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.orderDelivery.findUnique
        .mockResolvedValueOnce({ id: 1, unitStoreId: 10 })
        .mockResolvedValueOnce({ status: "finished" });
      const promise = sut.updateOrder(1, cancelInfo());
      await expect(promise).rejects.toBeInstanceOf(OrderStatusTransitionError);
      expect(prisma.product.update).not.toHaveBeenCalled();
    });

    test("Should not restore stock twice for a concurrent cancel that lost the race", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDeliveryItem.findMany.mockResolvedValue([{ productId: 1, quantity: 5 }]);
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.orderDelivery.findUnique
        .mockResolvedValueOnce({ id: 1, unitStoreId: 10 })
        .mockResolvedValueOnce({ status: "canceled" });
      await expect(sut.updateOrder(1, cancelInfo())).rejects.toBeInstanceOf(OrderCanceledError);
      expect(prisma.product.update).not.toHaveBeenCalled();
    });
  });

  describe("updateOrder() not canceled guard", () => {
    test("Should send status not canceled in the where of a regular update", async () => {
      const { sut, prisma } = makeSut();
      await sut.updateOrder(1, { status: "delivered" });
      expect(prisma.orderDelivery.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1, status: { not: "canceled" } },
        }),
      );
    });

    test("Should throw OrderCanceledError when the update misses because the order is canceled", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.update.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("x", { code: "P2025", clientVersion: "6.7.0" }),
      );
      prisma.orderDelivery.findFirst.mockResolvedValueOnce({ status: "canceled" });
      await expect(sut.updateOrder(1, { status: "delivered" })).rejects.toBeInstanceOf(
        OrderCanceledError,
      );
    });

    test("Should throw NotFoundError when the update misses and the order is not canceled", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.update.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("x", { code: "P2025", clientVersion: "6.7.0" }),
      );
      prisma.orderDelivery.findFirst.mockResolvedValueOnce(null);
      await expect(sut.updateOrder(1, { status: "delivered" })).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    test("Should rethrow non-P2025 errors from update", async () => {
      const { sut, prisma } = makeSut();
      const error = new Error("db down");
      prisma.orderDelivery.update.mockRejectedValueOnce(error);
      await expect(sut.updateOrder(1, { status: "delivered" })).rejects.toBe(error);
    });

    test("Should throw OrderCanceledError for an entregador when the order is canceled", async () => {
      const { sut, prisma } = makeSut();
      mockedGetAccountScope.mockResolvedValueOnce(entregadorScope(8));
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.orderDelivery.findFirst.mockResolvedValueOnce({ status: "canceled" });
      await expect(
        sut.updateOrder(1, { status: "delivered", accountId: 5 }),
      ).rejects.toBeInstanceOf(OrderCanceledError);
      expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1, deliverymanId: 8, status: { not: "canceled" } },
        }),
      );
    });
  });

  describe("deleteById()", () => {
    test("Should throw if order does not exist", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce(null);
      await expect(sut.deleteById(1)).rejects.toThrow("Pedido nao encontrado");
    });

    test("Should not check scope when accountId is not given", async () => {
      const { sut } = makeSut();
      await sut.deleteById(1);
      expect(mockedGetAccountScope).not.toHaveBeenCalled();
    });

    test("Should throw if accountId is given and existing order's unit is not visible in scope", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce({
        id: 1,
        unitStoreId: 50,
      });
      mockedGetAccountScope.mockResolvedValueOnce({ visibleUnitIds: [10] });
      await expect(sut.deleteById(1, 3)).rejects.toThrow(
        "Sem permissao para deletar entrega dessa loja",
      );
    });

    test("Should cancel the order, restore stock and then delete when the order was not canceled", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDeliveryItem.findMany.mockResolvedValueOnce([
        { productId: 3, quantity: 2 },
      ]);
      await sut.deleteById(1);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith({
        where: { id: 1, status: { not: "canceled" } },
        data: { status: "canceled" },
      });
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { stock: { increment: 2 } },
      });
      expect(prisma.orderDelivery.delete).toHaveBeenCalledWith({ where: { id: 1 } });
      const restoreOrder = prisma.product.update.mock.invocationCallOrder[0];
      const deleteOrder = prisma.orderDelivery.delete.mock.invocationCallOrder[0];
      expect(restoreOrder).toBeLessThan(deleteOrder);
    });

    test("Should not restore stock when the order was already canceled", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.updateMany.mockResolvedValueOnce({ count: 0 });
      prisma.orderDeliveryItem.findMany.mockResolvedValue([{ productId: 3, quantity: 2 }]);
      await sut.deleteById(1);
      expect(prisma.orderDeliveryItem.findMany).not.toHaveBeenCalled();
      expect(prisma.product.update).not.toHaveBeenCalled();
      expect(prisma.orderDelivery.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    test("Should not emit realtime when the transaction fails", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.delete.mockRejectedValueOnce(new Error("db down"));
      await expect(sut.deleteById(1)).rejects.toThrow("db down");
      expect(mockedEmitDeliveryRealtime).not.toHaveBeenCalled();
    });

    test("Should call prisma.orderDelivery.delete with correct id", async () => {
      const { sut, prisma } = makeSut();
      await sut.deleteById(1);
      expect(prisma.orderDelivery.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    test("Should resolve rootStoreId and emit realtime event when existing order has unitStoreId", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce({
        id: 1,
        unitStoreId: 10,
      });
      await sut.deleteById(1);
      expect(mockedResolveRootStoreId).toHaveBeenCalledWith(prisma, 10);
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith({
        eventType: "deleted",
        unitStoreId: 10,
        rootStoreId: 99,
        orderId: 1,
      });
    });

    test("Should emit realtime event with null values when existing order has no unitStoreId", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce({
        id: 1,
        unitStoreId: null,
      });
      await sut.deleteById(1);
      expect(mockedResolveRootStoreId).not.toHaveBeenCalled();
      expect(mockedEmitDeliveryRealtime).toHaveBeenCalledWith(
        expect.objectContaining({ unitStoreId: null, rootStoreId: null }),
      );
    });

    test("Should return success message", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.findUnique.mockResolvedValueOnce({
        id: 1,
        unitStoreId: null,
      });
      const message = await sut.deleteById(1);
      expect(message).toBe("Deletado com Sucesso");
    });

    test("Should throw if prisma.orderDelivery.delete throws", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.delete.mockRejectedValueOnce(new Error());
      await expect(sut.deleteById(1)).rejects.toThrow();
    });

    test("Should throw NotFoundError if prisma.orderDelivery.delete throws a known Prisma error", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.delete.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("x", { code: "P2025", clientVersion: "6.7.0" }));
      await expect(sut.deleteById(1)).rejects.toBeInstanceOf(NotFoundError);
    });

    test("Should rethrow unknown errors from prisma.orderDelivery.delete as they are", async () => {
      const { sut, prisma } = makeSut();
      const error = new Error("db down");
      prisma.orderDelivery.delete.mockRejectedValueOnce(error);
      await expect(sut.deleteById(1)).rejects.toBe(error);
    });

    test("Should throw ResourceInUseError if prisma.orderDelivery.delete fails on a foreign key", async () => {
      const { sut, prisma } = makeSut();
      prisma.orderDelivery.delete.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("x", { code: "P2003", clientVersion: "6.7.0" }));
      await expect(sut.deleteById(1)).rejects.toBeInstanceOf(ResourceInUseError);
    });
  });
});
