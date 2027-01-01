import express, { Express } from "express";
import request from "supertest";
import setupMiddleware from "../config/middlewares";
import setupRoutes from "../config/routes";
import { docsRouter } from "./docs-router";
import { openApiDocument } from "./openapi";

jest.mock("../../infra/db/prisma/client", () => ({
  prisma: jest.requireActual("../../test/route-harness").createPrismaMock(),
}));

interface Layer {
  handle: { stack?: Layer[] };
  route?: { path: string; methods: Record<string, boolean> };
}

const listRegisteredRoutes = (app: Express): string[] => {
  const { stack } = (app as unknown as { _router: { stack: Layer[] } })._router;
  const apiRoutes =
    stack.find((layer) => layer.handle.stack)?.handle.stack ?? [];
  return apiRoutes.flatMap(({ route }) =>
    route
      ? Object.keys(route.methods).map(
          (method) => `${method} ${route.path.replace(/:(\w+)/g, "{$1}")}`,
        )
      : [],
  );
};

const listDocumentedRoutes = (): string[] =>
  Object.entries(openApiDocument.paths).flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => `${method} ${path}`),
  );

describe("API docs", () => {
  const app = express();
  setupMiddleware(app);
  app.use("/api/docs", docsRouter);

  test("Should serve the page as html and allow only the docs assets", async () => {
    const response = await request(app).get("/api/docs/");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/text\/html/);
    expect(response.headers["content-security-policy"]).toContain(
      "script-src 'self' https://cdn.jsdelivr.net",
    );
    expect(response.text).toContain("swagger-ui-bundle.js");
  });

  test("Should serve the init script as javascript", async () => {
    const response = await request(app).get("/api/docs/init.js");

    expect(response.headers["content-type"]).toMatch(/javascript/);
    expect(response.text).toContain("/api/docs/openapi.json");
  });

  test("Should serve the specification as json", async () => {
    const response = await request(app).get("/api/docs/openapi.json");

    expect(response.headers["content-type"]).toMatch(/json/);
    expect(response.body).toEqual(JSON.parse(JSON.stringify(openApiDocument)));
  });

  test("Should document every registered route and nothing else", () => {
    const routesApp = express();
    setupRoutes(routesApp);

    expect(listDocumentedRoutes().sort()).toEqual(
      listRegisteredRoutes(routesApp).sort(),
    );
  });

  test("Should only reference existing schemas", () => {
    const references =
      JSON.stringify(openApiDocument).match(/#\/components\/schemas\/\w+/g) ??
      [];
    const names = new Set(
      references.map((reference) => reference.split("/").pop()),
    );

    expect(Object.keys(openApiDocument.components.schemas)).toEqual(
      expect.arrayContaining([...names]),
    );
  });

  test("Should keep only login and refresh token public", () => {
    const publicRoutes = Object.entries(openApiDocument.paths)
      .filter(([, operations]) =>
        Object.values(operations).some(({ security }) => security),
      )
      .map(([path]) => path);

    expect(publicRoutes).toEqual(["/login", "/refresh-token"]);
  });
});
