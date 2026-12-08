import request from "supertest";
import {
  PrismaMock,
  makeAccessToken,
  makeFakeAccount,
  mockAuthenticatedAccount,
} from "../../test/route-harness";
import { prisma as prismaClient } from "../../infra/db/prisma/client";
import app from "../config/app";

jest.mock("../../infra/db/prisma/client", () => ({
  prisma: jest.requireActual("../../test/route-harness").createPrismaMock(),
}));

const prisma = prismaClient as unknown as PrismaMock;

const OWN_DELIVERYMAN_ID = 7;

const deliverymanAccount = makeFakeAccount({ id: 1, role: "entregador" });
const adminAccount = makeFakeAccount({ id: 1, role: "admin" });

const mockDeliverymanLink = (deliverymanId: number | null): void => {
  prisma.deliveryman.findUnique.mockImplementation(
    async (args: { where: { accountId?: number } }) =>
      deliverymanId !== null && args?.where?.accountId === deliverymanAccount.id
        ? { id: deliverymanId }
        : null,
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

describe("GET /api/vehicle", () => {
  const getVehicles = () =>
    request(app).get("/api/vehicle").set("x-access-token", token);

  test("filtra pelo entregador vinculado quando a conta é entregador", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    prisma.vehicle.findMany.mockResolvedValue([
      { id: 3, plate: "ABC1D23", model: "Fiorino", deliverymanId: 7 },
    ]);

    const response = await getVehicles();

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { deliverymanId: OWN_DELIVERYMAN_ID } }),
    );
  });

  test("responde 200 com lista vazia sem consultar veículos quando não há vínculo", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockDeliverymanLink(null);

    const response = await getVehicles();

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
    expect(prisma.vehicle.findMany).not.toHaveBeenCalled();
  });

  test("não filtra para admin", async () => {
    mockAuthenticatedAccount(prisma, adminAccount);
    prisma.vehicle.findMany.mockResolvedValue([]);

    const response = await getVehicles();

    expect(response.status).toBe(200);
    expect(prisma.vehicle.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.vehicle.findMany.mock.calls[0][0].where).toBeUndefined();
    expect(prisma.deliveryman.findUnique).not.toHaveBeenCalled();
  });
});
