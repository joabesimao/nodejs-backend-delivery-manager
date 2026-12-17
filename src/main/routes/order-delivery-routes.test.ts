import request from "supertest";
import {
  PrismaMock,
  makeAccessToken,
  makeFakeAccount,
  mockAuthenticatedAccount,
  mockUnitStoreTree,
} from "../../test/route-harness";
import { prisma as prismaClient } from "../../infra/db/prisma/client";
import app from "../config/app";

jest.mock("../../infra/db/prisma/client", () => ({
  prisma: jest.requireActual("../../test/route-harness").createPrismaMock(),
}));

const prisma = prismaClient as unknown as PrismaMock;

const OWN_DELIVERYMAN_ID = 7;

const deliverymanAccount = makeFakeAccount({
  id: 1,
  role: "entregador",
  unitStoreId: 10,
});

const makeOrder = (overrides: Record<string, unknown> = {}) => ({
  id: 50,
  amount: 30,
  quantity: "1",
  status: "actived",
  unitStoreId: 10,
  deliverymanId: OWN_DELIVERYMAN_ID,
  deliveryman: { id: OWN_DELIVERYMAN_ID, name: "Ana", lastName: "Silva" },
  unitStore: { id: 10, name: "Matriz" },
  Register: null,
  items: [],
  ...overrides,
});

const mockDeliverymanLink = (deliverymanId: number | null): void => {
  prisma.deliveryman.findUnique.mockImplementation(
    async (args: { where: { accountId?: number } }) =>
      deliverymanId !== null && args?.where?.accountId === deliverymanAccount.id
        ? { id: deliverymanId }
        : null,
  );
};

const mockOwnOrders = (orders: Array<ReturnType<typeof makeOrder>>): void => {
  prisma.orderDelivery.findFirst.mockImplementation(
    async (args: { where: { id: number; deliverymanId: number } }) =>
      orders.find(
        (order) =>
          order.id === args.where.id &&
          order.deliverymanId === args.where.deliverymanId,
      ) ?? null,
  );
};

let token: string;

beforeAll(async () => {
  token = await makeAccessToken(1);
});

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "info").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("GET /api/orderDelivery/ranking/deliveryman", () => {
  test("responde 403 para entregador", async () => {
    mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "entregador" }));
    const response = await request(app)
      .get("/api/orderDelivery/ranking/deliveryman")
      .set("x-access-token", token);
    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: "Access Denied" });
  });
});

describe("GET /api/orderDelivery/:id como entregador", () => {
  beforeEach(() => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockUnitStoreTree(prisma, { 10: null });
  });

  const getOrder = (id: number) =>
    request(app).get(`/api/orderDelivery/${id}`).set("x-access-token", token);

  test("responde 200 com o próprio pedido", async () => {
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    mockOwnOrders([makeOrder()]);

    const response = await getOrder(50);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: 50, deliverymanId: 7 });
    expect(prisma.orderDelivery.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 50, deliverymanId: 7 } }),
    );
  });

  test("responde 404 para pedido de outro entregador, igual a pedido inexistente", async () => {
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    mockOwnOrders([makeOrder({ id: 51, deliverymanId: 8 })]);

    const otherDeliverymanOrder = await getOrder(51);
    const missingOrder = await getOrder(999);

    expect(otherDeliverymanOrder.status).toBe(404);
    expect(missingOrder.status).toBe(404);
    expect(otherDeliverymanOrder.body).toEqual(missingOrder.body);
    expect(prisma.orderDelivery.findUnique).not.toHaveBeenCalled();
  });

  test("responde 404 quando a conta não está vinculada a um entregador", async () => {
    mockDeliverymanLink(null);
    mockOwnOrders([makeOrder()]);

    const response = await getOrder(50);

    expect(response.status).toBe(404);
    expect(prisma.orderDelivery.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 50, deliverymanId: -1 } }),
    );
  });
});

describe("PUT /api/orderDelivery/:id como entregador", () => {
  beforeEach(() => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockUnitStoreTree(prisma, { 10: null });
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
  });

  const updateOrder = (id: number) =>
    request(app)
      .put(`/api/orderDelivery/${id}`)
      .set("x-access-token", token)
      .send({ status: "delivered" });

  test("responde 404 e não altera pedido de outro entregador", async () => {
    mockOwnOrders([makeOrder({ id: 51, deliverymanId: 8 })]);

    const response = await updateOrder(51);

    expect(response.status).toBe(404);
    expect(prisma.orderDelivery.updateMany).not.toHaveBeenCalled();
    expect(prisma.orderDelivery.update).not.toHaveBeenCalled();
  });

  test("responde 404 quando o pedido deixa de ser dele antes da atualização", async () => {
    mockOwnOrders([makeOrder()]);
    prisma.orderDelivery.updateMany.mockResolvedValue({ count: 0 });

    const response = await updateOrder(50);

    expect(response.status).toBe(404);
    expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 50, deliverymanId: 7, status: { not: "canceled" } },
      }),
    );
    expect(prisma.orderDelivery.update).not.toHaveBeenCalled();
  });

  test("responde 200 ao atualizar o status do próprio pedido", async () => {
    mockOwnOrders([makeOrder()]);
    prisma.orderDelivery.updateMany.mockResolvedValue({ count: 1 });
    prisma.orderDelivery.findUnique.mockResolvedValue(
      makeOrder({ status: "delivered" }),
    );

    const response = await updateOrder(50);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: 50, status: "delivered" });
  });
});

const dbItem = (
  id: number,
  productId: number,
  quantity: number,
  unitPrice: number | string,
  name: string,
) => ({ id, productId, quantity, unitPrice, product: { name } });

describe("POST /api/orderDelivery com itens", () => {
  beforeEach(() => {
    mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "admin" }));
    prisma.register.findUnique.mockResolvedValue({ id: 3 });
  });

  const createOrder = (body: Record<string, unknown>) =>
    request(app)
      .post("/api/orderDelivery")
      .set("x-access-token", token)
      .send(body);

  test("responde 200 com amount calculado, quantity string e itens, baixando o estoque", async () => {
    prisma.product.findMany.mockResolvedValue([
      { id: 1, price: 10.1 },
      { id: 2, price: 3 },
    ]);
    prisma.product.updateMany.mockResolvedValue({ count: 1 });
    prisma.orderDelivery.create.mockImplementation(
      async (args: { data: { amount: number; quantity: string } }) =>
        makeOrder({
          amount: args.data.amount,
          quantity: args.data.quantity,
          items: [
            dbItem(1, 1, 2, 10.1, "Pizza"),
            dbItem(2, 2, 1, 3, "Suco"),
          ],
        }),
    );

    const response = await createOrder({
      registerId: 3,
      items: [
        { productId: 2, quantity: 1 },
        { productId: 1, quantity: 2 },
      ],
    });

    expect(response.status).toBe(200);
    expect(response.body.amount).toBe(23.2);
    expect(response.body.quantity).toBe("3");
    expect(response.body.items).toEqual([
      { id: 1, productId: 1, productName: "Pizza", quantity: 2, unitPrice: 10.1 },
      { id: 2, productId: 2, productName: "Suco", quantity: 1, unitPrice: 3 },
    ]);
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [1, 2] }, status: true },
      }),
    );
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: { id: 1, stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: { id: 2, stock: { gte: 1 } },
      data: { stock: { decrement: 1 } },
    });
  });

  test("soma quantidades de itens repetidos do mesmo produto", async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1, price: 5 }]);
    prisma.product.updateMany.mockResolvedValue({ count: 1 });
    prisma.orderDelivery.create.mockResolvedValue(
      makeOrder({ amount: 20, quantity: "4", items: [dbItem(1, 1, 4, 5, "Pizza")] }),
    );

    const response = await createOrder({
      registerId: 3,
      items: [
        { productId: 1, quantity: 1 },
        { productId: 1, quantity: 3 },
      ],
    });

    expect(response.status).toBe(200);
    expect(prisma.product.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: { id: 1, stock: { gte: 4 } },
      data: { stock: { decrement: 4 } },
    });
  });

  test("sem items continua exigindo amount e quantity", async () => {
    const response = await createOrder({ registerId: 3 });

    expect(response.status).toBe(400);
    expect(prisma.orderDelivery.create).not.toHaveBeenCalled();
  });

  test("sem items e com amount e quantity cria o pedido como antes", async () => {
    prisma.orderDelivery.create.mockResolvedValue(
      makeOrder({ amount: 45.5, quantity: "2" }),
    );

    const response = await createOrder({
      registerId: 3,
      amount: 45.5,
      quantity: "2",
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ amount: 45.5, quantity: "2", items: [] });
    expect(prisma.product.updateMany).not.toHaveBeenCalled();
  });

  test.each([
    ["lista vazia", []],
    ["não é lista", { productId: 1, quantity: 1 }],
    ["quantity zero", [{ productId: 1, quantity: 0 }]],
    ["quantity negativa", [{ productId: 1, quantity: -2 }]],
    ["quantity decimal", [{ productId: 1, quantity: 1.5 }]],
    ["quantity string", [{ productId: 1, quantity: "2" }]],
    ["sem productId", [{ quantity: 1 }]],
    ["item nulo", [null]],
  ])("responde 400 para items inválidos (%s)", async (_label, items) => {
    const response = await createOrder({ registerId: 3, items });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Invalid param: items" });
    expect(prisma.product.updateMany).not.toHaveBeenCalled();
    expect(prisma.orderDelivery.create).not.toHaveBeenCalled();
  });

  test("responde 400 para produto inexistente ou inativo sem baixar estoque", async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1, price: 10 }]);

    const response = await createOrder({
      registerId: 3,
      items: [
        { productId: 1, quantity: 1 },
        { productId: 99, quantity: 1 },
      ],
    });

    expect(response.status).toBe(400);
    expect(prisma.product.updateMany).not.toHaveBeenCalled();
    expect(prisma.orderDelivery.create).not.toHaveBeenCalled();
  });

  test("responde 409 quando o estoque é insuficiente e não cria o pedido", async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1, price: 10 }]);
    prisma.product.updateMany.mockResolvedValue({ count: 0 });

    const response = await createOrder({
      registerId: 3,
      items: [{ productId: 1, quantity: 50 }],
    });

    expect(response.status).toBe(409);
    expect(response.body).toHaveProperty("error");
    expect(prisma.orderDelivery.create).not.toHaveBeenCalled();
  });

  test("responde 403 para entregador", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);

    const response = await createOrder({
      registerId: 3,
      items: [{ productId: 1, quantity: 1 }],
    });

    expect(response.status).toBe(403);
    expect(prisma.product.updateMany).not.toHaveBeenCalled();
  });
});

describe("GET de pedidos traz items", () => {
  beforeEach(() => {
    mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "admin" }));
  });

  const itemizedOrder = () =>
    makeOrder({
      items: [dbItem(1, 4, 2, "12.50", "Pizza")],
    });

  const expectedItems = [
    { id: 1, productId: 4, productName: "Pizza", quantity: 2, unitPrice: 12.5 },
  ];

  test("GET /orderDelivery lista com items mapeados", async () => {
    prisma.orderDelivery.findMany.mockResolvedValue([itemizedOrder()]);

    const response = await request(app)
      .get("/api/orderDelivery")
      .set("x-access-token", token);

    expect(response.status).toBe(200);
    expect(response.body[0].items).toEqual(expectedItems);
  });

  test("GET /orderDelivery/:id traz items mapeados", async () => {
    prisma.orderDelivery.findUnique.mockResolvedValue(itemizedOrder());

    const response = await request(app)
      .get("/api/orderDelivery/50")
      .set("x-access-token", token);

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual(expectedItems);
  });
});

describe("PUT /api/orderDelivery/:id cancelamento", () => {
  const cancel = (id = 50) =>
    request(app)
      .put(`/api/orderDelivery/${id}`)
      .set("x-access-token", token)
      .send({ status: "canceled" });

  const arrangeCancel = (status: string) => {
    const current = makeOrder({
      status,
      items: [dbItem(1, 4, 2, 10, "Pizza"), dbItem(2, 5, 1, 3, "Suco")],
    });
    prisma.orderDelivery.findUnique.mockResolvedValue(current);
    prisma.orderDelivery.updateMany.mockResolvedValue({ count: 1 });
    prisma.orderDeliveryItem.findMany.mockResolvedValue([
      { productId: 4, quantity: 2 },
      { productId: 5, quantity: 1 },
    ]);
    prisma.product.update.mockResolvedValue({});
    prisma.orderDelivery.findUniqueOrThrow.mockResolvedValue({
      ...current,
      status: "canceled",
    });
  };

  beforeEach(() => {
    mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "admin" }));
  });

  test.each(["actived", "delivered"])(
    "operador cancela pedido %s e devolve o estoque",
    async (status) => {
      arrangeCancel(status);

      const response = await cancel();

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ id: 50, status: "canceled" });
      expect(prisma.orderDelivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 50, status: { in: ["actived", "delivered"] } },
          data: expect.objectContaining({ status: "canceled" }),
        }),
      );
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: { stock: { increment: 2 } },
      });
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: { stock: { increment: 1 } },
      });
    },
  );

  test("responde 403 para entregador e não altera nada", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockUnitStoreTree(prisma, { 10: null });
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    mockOwnOrders([makeOrder()]);

    const response = await cancel();

    expect(response.status).toBe(403);
    expect(prisma.orderDelivery.updateMany).not.toHaveBeenCalled();
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  test("responde 409 ao cancelar pedido já cancelado, sem devolver estoque de novo", async () => {
    prisma.orderDelivery.findUnique.mockResolvedValue(
      makeOrder({ status: "canceled" }),
    );

    const response = await cancel();

    expect(response.status).toBe(409);
    expect(prisma.orderDelivery.updateMany).not.toHaveBeenCalled();
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  test("responde 409 ao cancelar pedido finished", async () => {
    prisma.orderDelivery.findUnique.mockResolvedValue(
      makeOrder({ status: "finished" }),
    );

    const response = await cancel();

    expect(response.status).toBe(409);
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  test("responde 409 quando a corrida muda o pedido para cancelado durante o cancelamento", async () => {
    prisma.orderDelivery.findUnique
      .mockResolvedValueOnce(makeOrder({ status: "actived" }))
      .mockResolvedValueOnce(makeOrder({ status: "actived" }))
      .mockResolvedValueOnce({ status: "canceled" });
    prisma.orderDelivery.updateMany.mockResolvedValue({ count: 0 });

    const response = await cancel();

    expect(response.status).toBe(409);
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  test.each([
    ["status", { status: "delivered" }],
    ["quantity", { quantity: "5" }],
    ["amount", { amount: 99 }],
  ])("qualquer update (%s) em pedido cancelado responde 409", async (_field, body) => {
    prisma.orderDelivery.findUnique.mockResolvedValue(
      makeOrder({ status: "canceled" }),
    );

    const response = await request(app)
      .put("/api/orderDelivery/50")
      .set("x-access-token", token)
      .send(body);

    expect(response.status).toBe(409);
    expect(prisma.orderDelivery.update).not.toHaveBeenCalled();
    expect(prisma.orderDelivery.updateMany).not.toHaveBeenCalled();
  });

  test("entregador também recebe 409 ao atualizar pedido cancelado", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockUnitStoreTree(prisma, { 10: null });
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    mockOwnOrders([makeOrder({ status: "canceled" })]);

    const response = await request(app)
      .put("/api/orderDelivery/50")
      .set("x-access-token", token)
      .send({ status: "delivered" });

    expect(response.status).toBe(409);
    expect(prisma.orderDelivery.updateMany).not.toHaveBeenCalled();
  });

  test("responde 400 para status inválido", async () => {
    const response = await request(app)
      .put("/api/orderDelivery/50")
      .set("x-access-token", token)
      .send({ status: "refunded" });

    expect(response.status).toBe(400);
  });

  test("alterar amount de pedido com itens responde 403", async () => {
    prisma.orderDelivery.findUnique.mockResolvedValue(
      makeOrder({ items: [dbItem(1, 4, 2, 10, "Pizza")], amount: 20 }),
    );

    const response = await request(app)
      .put("/api/orderDelivery/50")
      .set("x-access-token", token)
      .send({ amount: 999 });

    expect(response.status).toBe(403);
    expect(prisma.orderDelivery.update).not.toHaveBeenCalled();
  });

  test("alterar amount de pedido sem itens continua permitido", async () => {
    prisma.orderDelivery.findUnique.mockResolvedValue(makeOrder());
    prisma.orderDelivery.update.mockResolvedValue(makeOrder({ amount: 99 }));

    const response = await request(app)
      .put("/api/orderDelivery/50")
      .set("x-access-token", token)
      .send({ amount: 99 });

    expect(response.status).toBe(200);
    expect(response.body.amount).toBe(99);
  });

  test("atualizar status em pedido com itens, sem mudar amount, é permitido", async () => {
    const current = makeOrder({
      items: [dbItem(1, 4, 2, 10, "Pizza")],
      amount: 20,
    });
    prisma.orderDelivery.findUnique.mockResolvedValue(current);
    prisma.orderDelivery.update.mockResolvedValue({
      ...current,
      status: "delivered",
    });

    const response = await request(app)
      .put("/api/orderDelivery/50")
      .set("x-access-token", token)
      .send({ status: "delivered", amount: 20 });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("delivered");
  });
});

describe("DELETE /api/orderDelivery/:id", () => {
  const remove = () =>
    request(app).delete("/api/orderDelivery/50").set("x-access-token", token);

  beforeEach(() => {
    mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "admin" }));
    prisma.orderDelivery.findUnique.mockResolvedValue({
      id: 50,
      unitStoreId: null,
    });
    prisma.orderDeliveryItem.findMany.mockResolvedValue([
      { productId: 4, quantity: 2 },
    ]);
    prisma.product.update.mockResolvedValue({});
    prisma.orderDelivery.delete.mockResolvedValue({});
  });

  test("admin exclui pedido ativo e devolve o estoque", async () => {
    prisma.orderDelivery.updateMany.mockResolvedValue({ count: 1 });

    const response = await remove();

    expect(response.status).toBe(200);
    expect(prisma.product.update).toHaveBeenCalledWith({
      where: { id: 4 },
      data: { stock: { increment: 2 } },
    });
    expect(prisma.orderDelivery.delete).toHaveBeenCalledWith({
      where: { id: 50 },
    });
  });

  test("excluir pedido já cancelado não devolve estoque de novo", async () => {
    prisma.orderDelivery.updateMany.mockResolvedValue({ count: 0 });

    const response = await remove();

    expect(response.status).toBe(200);
    expect(prisma.product.update).not.toHaveBeenCalled();
    expect(prisma.orderDelivery.delete).toHaveBeenCalledTimes(1);
  });

  test("responde 403 para quem não é admin", async () => {
    mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "user" }));

    const response = await remove();

    expect(response.status).toBe(403);
    expect(prisma.orderDelivery.delete).not.toHaveBeenCalled();
    expect(prisma.product.update).not.toHaveBeenCalled();
  });
});
