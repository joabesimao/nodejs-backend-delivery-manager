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
      expect.objectContaining({ where: { id: 50, deliverymanId: 7 } }),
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
