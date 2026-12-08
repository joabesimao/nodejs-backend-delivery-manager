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

const mockVehicles = (
  vehicles: Array<{ id: number; deliverymanId: number | null }>,
): void => {
  prisma.vehicle.findUnique.mockImplementation(
    async (args: { where: { id: number } }) => {
      const found = vehicles.find((vehicle) => vehicle.id === args.where.id);
      return found ? { ...found, plate: "ABC1D23", model: "Fiorino" } : null;
    },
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

const body = (overrides: Record<string, unknown> = {}) => ({
  vehicleId: 3,
  deliverymanId: 99,
  km: 1000,
  liters: 20,
  pricePerLiter: 7.5,
  totalValue: 150,
  refillDate: "2026-09-23",
  ...overrides,
});

const createdRefill = {
  id: 1,
  vehicleId: 3,
  deliverymanId: OWN_DELIVERYMAN_ID,
  km: 1000,
  liters: 20,
  pricePerLiter: 7.5,
  totalValue: 150,
  refillDate: new Date("2026-09-23T00:00:00.000Z"),
};

describe("GET /api/fuel-refill", () => {
  const getRefills = (query = "") =>
    request(app).get(`/api/fuel-refill${query}`).set("x-access-token", token);

  test("filtra pelo dono do veículo e combina com os filtros da query", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    prisma.fuelRefill.findMany.mockResolvedValue([]);

    const response = await getRefills("?vehicleId=3&deliverymanId=9");

    expect(response.status).toBe(200);
    expect(prisma.fuelRefill.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          vehicleId: 3,
          deliverymanId: 9,
          vehicle: { deliverymanId: OWN_DELIVERYMAN_ID },
        },
      }),
    );
  });

  test("responde 200 com lista vazia quando não há vínculo", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockDeliverymanLink(null);

    const response = await getRefills();

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
    expect(prisma.fuelRefill.findMany).not.toHaveBeenCalled();
  });

  test("não filtra pelo dono do veículo para admin", async () => {
    mockAuthenticatedAccount(prisma, adminAccount);
    prisma.fuelRefill.findMany.mockResolvedValue([]);

    const response = await getRefills("?vehicleId=3");

    expect(response.status).toBe(200);
    expect(prisma.fuelRefill.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { vehicleId: 3 } }),
    );
  });
});

describe("POST /api/fuel-refill", () => {
  const postRefill = (payload: Record<string, unknown> = body()) =>
    request(app)
      .post("/api/fuel-refill")
      .set("x-access-token", token)
      .send(payload);

  beforeEach(() => {
    prisma.fuelRefill.findMany.mockResolvedValue([]);
    prisma.fuelRefill.create.mockResolvedValue(createdRefill);
  });

  test("responde 200 e grava o entregador da conta mesmo com outro no body", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    mockVehicles([{ id: 3, deliverymanId: OWN_DELIVERYMAN_ID }]);

    const response = await postRefill();

    expect(response.status).toBe(200);
    expect(prisma.fuelRefill.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          vehicleId: 3,
          deliverymanId: OWN_DELIVERYMAN_ID,
        }),
      }),
    );
  });

  test("responde 404 idêntico para veículo de outro entregador e inexistente", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockDeliverymanLink(OWN_DELIVERYMAN_ID);
    mockVehicles([{ id: 4, deliverymanId: 8 }]);

    const otherVehicle = await postRefill(body({ vehicleId: 4, km: 1 }));
    const missingVehicle = await postRefill(body({ vehicleId: 999, km: 1 }));

    expect(otherVehicle.status).toBe(404);
    expect(missingVehicle.status).toBe(404);
    expect(otherVehicle.body).toEqual(missingVehicle.body);
    expect(prisma.fuelRefill.findMany).not.toHaveBeenCalled();
    expect(prisma.fuelRefill.create).not.toHaveBeenCalled();
  });

  test("responde 404 quando a conta não está vinculada a um entregador", async () => {
    mockAuthenticatedAccount(prisma, deliverymanAccount);
    mockDeliverymanLink(null);
    mockVehicles([{ id: 3, deliverymanId: OWN_DELIVERYMAN_ID }]);

    const response = await postRefill();

    expect(response.status).toBe(404);
    expect(prisma.vehicle.findUnique).not.toHaveBeenCalled();
    expect(prisma.fuelRefill.create).not.toHaveBeenCalled();
  });

  test("admin mantém o deliverymanId do body sem consultar o veículo", async () => {
    mockAuthenticatedAccount(prisma, adminAccount);

    const response = await postRefill();

    expect(response.status).toBe(200);
    expect(prisma.vehicle.findUnique).not.toHaveBeenCalled();
    expect(prisma.fuelRefill.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ deliverymanId: 99 }),
      }),
    );
  });
});
