import request from "supertest";
import { Prisma } from "@prisma/client";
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

let token: string;

beforeAll(async () => {
  token = await makeAccessToken(1);
});

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "info").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "admin" }));
});

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("falha", {
    code,
    clientVersion: "test",
  });

describe("DELETE /api/product/:id", () => {
  const remove = (id = 5) =>
    request(app).delete(`/api/product/${id}`).set("x-access-token", token);

  test("responde 200 ao excluir produto sem itens de pedido", async () => {
    prisma.product.delete.mockResolvedValue({ id: 5 });

    const response = await remove();

    expect(response.status).toBe(200);
    expect(prisma.product.delete).toHaveBeenCalledWith({ where: { id: 5 } });
  });

  test("responde 409 quando o produto tem itens de pedido (violação de FK)", async () => {
    prisma.product.delete.mockRejectedValue(prismaError("P2003"));

    const response = await remove();

    expect(response.status).toBe(409);
    expect(response.body).toHaveProperty("error");
  });

  test("responde 404 quando o produto não existe", async () => {
    prisma.product.delete.mockRejectedValue(prismaError("P2025"));

    const response = await remove(999);

    expect(response.status).toBe(404);
  });

  test("responde 403 para quem não é admin", async () => {
    mockAuthenticatedAccount(prisma, makeFakeAccount({ role: "user" }));

    const response = await remove();

    expect(response.status).toBe(403);
    expect(prisma.product.delete).not.toHaveBeenCalled();
  });

  test("responde 401 sem token", async () => {
    const response = await request(app).delete("/api/product/5");

    expect(response.status).toBe(401);
  });
});
