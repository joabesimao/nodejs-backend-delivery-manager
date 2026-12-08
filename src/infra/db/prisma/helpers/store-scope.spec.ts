import { PrismaClient } from "@prisma/client";
import {
  getAccountScope,
  listDescendantUnitIds,
  orderScopeWhere,
  resolveRootStoreId,
} from "./store-scope";

interface UnitStoreRow { id: number; parentStoreId: number | null }
interface AccountRow { id: number; role: string; unitStoreId: number | null }

interface PrismaStubOptions {
  unitStoreById?: Record<number, UnitStoreRow | null>;
  childrenByParentId?: Record<number, UnitStoreRow[]>;
  accountById?: Record<number, AccountRow | null>;
  deliverymanByAccountId?: Record<number, { id: number } | null>;
}

const makePrismaStub = (options: PrismaStubOptions = {}): PrismaClient => {
  const unitStoreById = options.unitStoreById ?? {};
  const childrenByParentId = options.childrenByParentId ?? {};
  const accountById = options.accountById ?? {};
  const deliverymanByAccountId = options.deliverymanByAccountId ?? {};

  return {
    unitStore: {
      findUnique: jest.fn(
        async ({ where: { id } }: { where: { id: number } }) => {
          return unitStoreById[id] ?? null;
        },
      ),
      findMany: jest.fn(
        async ({
          where: { parentStoreId },
        }: {
          where: { parentStoreId: number };
        }) => {
          return childrenByParentId[parentStoreId] ?? [];
        },
      ),
    },
    account: {
      findUnique: jest.fn(
        async ({ where: { id } }: { where: { id: number } }) => {
          return accountById[id] ?? null;
        },
      ),
    },
    deliveryman: {
      findUnique: jest.fn(
        async ({ where: { accountId } }: { where: { accountId: number } }) => {
          return deliverymanByAccountId[accountId] ?? null;
        },
      ),
    },
  } as unknown as PrismaClient;
};

describe("store-scope", () => {
  describe("resolveRootStoreId()", () => {
    test("Should return the same id when the unit store has no parent", async () => {
      const prisma = makePrismaStub({
        unitStoreById: { 1: { id: 1, parentStoreId: null } },
      });

      const rootId = await resolveRootStoreId(prisma, 1);

      expect(rootId).toBe(1);
    });

    test("Should walk up through parents until it reaches the top-level store", async () => {
      const prisma = makePrismaStub({
        unitStoreById: {
          3: { id: 3, parentStoreId: 2 },
          2: { id: 2, parentStoreId: 1 },
          1: { id: 1, parentStoreId: null },
        },
      });

      const rootId = await resolveRootStoreId(prisma, 3);

      expect(rootId).toBe(1);
    });

    test("Should fall back to the starting id when the unit store cannot be found", async () => {
      const prisma = makePrismaStub({ unitStoreById: {} });

      const rootId = await resolveRootStoreId(prisma, 99);

      expect(rootId).toBe(99);
    });
  });

  describe("listDescendantUnitIds()", () => {
    test("Should return only the root id when it has no children", async () => {
      const prisma = makePrismaStub({ childrenByParentId: {} });

      const ids = await listDescendantUnitIds(prisma, 1);

      expect(ids).toEqual([1]);
    });

    test("Should return the root plus all nested descendant ids", async () => {
      const prisma = makePrismaStub({
        childrenByParentId: {
          1: [
            { id: 2, parentStoreId: 1 },
            { id: 3, parentStoreId: 1 },
          ],
          2: [{ id: 4, parentStoreId: 2 }],
          3: [],
          4: [],
        },
      });

      const ids = await listDescendantUnitIds(prisma, 1);

      expect([...ids].sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
    });

    test("Should not process the same id twice when it is reachable through two different parents", async () => {
      const prisma = makePrismaStub({
        childrenByParentId: {
          1: [
            { id: 2, parentStoreId: 1 },
            { id: 3, parentStoreId: 1 },
          ],
          2: [{ id: 4, parentStoreId: 2 }],
          3: [{ id: 4, parentStoreId: 3 }],
          4: [],
        },
      });

      const ids = await listDescendantUnitIds(prisma, 1);

      expect([...ids].sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
      expect(ids.length).toBe(4);
    });

    test("Should not loop forever when the tree contains a cycle", async () => {
      const prisma = makePrismaStub({
        childrenByParentId: {
          1: [{ id: 2, parentStoreId: 1 }],
          2: [{ id: 1, parentStoreId: 2 }],
        },
      });

      const ids = await listDescendantUnitIds(prisma, 1);

      expect([...ids].sort((a, b) => a - b)).toEqual([1, 2]);
    });
  });

  describe("getAccountScope()", () => {
    test("Should return null when the account does not exist", async () => {
      const prisma = makePrismaStub({ accountById: { 1: null } });

      const scope = await getAccountScope(prisma, 1);

      expect(scope).toBeNull();
    });

    test("Should return an empty scope when the account has no unit store linked", async () => {
      const prisma = makePrismaStub({
        accountById: { 1: { id: 1, role: "admin", unitStoreId: null } },
      });

      const scope = await getAccountScope(prisma, 1);

      expect(scope).toEqual({
        accountId: 1,
        role: "principal",
        unitStoreId: null,
        rootStoreId: null,
        visibleUnitIds: [],
      });
    });

    test("Should normalize a non-admin role to branch and restrict visibility to its own unit", async () => {
      const prisma = makePrismaStub({
        accountById: { 2: { id: 2, role: "user", unitStoreId: 5 } },
        unitStoreById: { 5: { id: 5, parentStoreId: null } },
      });

      const scope = await getAccountScope(prisma, 2);

      expect(scope).toEqual({
        accountId: 2,
        role: "branch",
        unitStoreId: 5,
        rootStoreId: 5,
        visibleUnitIds: [5],
      });
    });

    test("Should normalize admin role to principal and expose all descendant units", async () => {
      const prisma = makePrismaStub({
        accountById: { 3: { id: 3, role: "admin", unitStoreId: 10 } },
        unitStoreById: {
          10: { id: 10, parentStoreId: 1 },
          1: { id: 1, parentStoreId: null },
        },
        childrenByParentId: {
          1: [
            { id: 10, parentStoreId: 1 },
            { id: 20, parentStoreId: 1 },
          ],
          10: [],
          20: [],
        },
      });

      const scope = await getAccountScope(prisma, 3);

      expect(scope?.role).toBe("principal");
      expect(scope?.rootStoreId).toBe(1);
      expect(scope?.unitStoreId).toBe(10);
      expect([...(scope?.visibleUnitIds ?? [])].sort((a, b) => a - b)).toEqual(
        [1, 10, 20],
      );
    });

    test("Should restrict an entregador to the deliveryman linked to the account", async () => {
      const prisma = makePrismaStub({
        accountById: { 4: { id: 4, role: "entregador", unitStoreId: 5 } },
        deliverymanByAccountId: { 4: { id: 8 } },
      });

      const scope = await getAccountScope(prisma, 4);

      expect(prisma.deliveryman.findUnique).toHaveBeenCalledWith({
        where: { accountId: 4 },
        select: { id: true },
      });
      expect(scope).toEqual({
        accountId: 4,
        role: "branch",
        unitStoreId: 5,
        rootStoreId: 5,
        visibleUnitIds: [5],
        deliverymanOnly: true,
        deliverymanId: 8,
      });
    });

    test("Should keep the same store scope a branch user of the same unit would have", async () => {
      const prisma = makePrismaStub({
        accountById: {
          4: { id: 4, role: "entregador", unitStoreId: 5 },
          2: { id: 2, role: "user", unitStoreId: 5 },
        },
        unitStoreById: { 5: { id: 5, parentStoreId: 1 }, 1: { id: 1, parentStoreId: null } },
        deliverymanByAccountId: { 4: { id: 8 } },
      });

      const entregador = await getAccountScope(prisma, 4);
      const user = await getAccountScope(prisma, 2);

      expect(entregador).toMatchObject({
        role: user?.role,
        unitStoreId: user?.unitStoreId,
        rootStoreId: 1,
        visibleUnitIds: user?.visibleUnitIds,
      });
    });

    test("Should return a null deliverymanId when the entregador has no linked deliveryman", async () => {
      const prisma = makePrismaStub({
        accountById: { 4: { id: 4, role: "entregador", unitStoreId: null } },
      });

      const scope = await getAccountScope(prisma, 4);

      expect(scope?.deliverymanOnly).toBe(true);
      expect(scope?.deliverymanId).toBeNull();
    });

    test("Should not query deliveryman for admin and user accounts", async () => {
      const prisma = makePrismaStub({
        accountById: {
          1: { id: 1, role: "admin", unitStoreId: null },
          2: { id: 2, role: "user", unitStoreId: 5 },
        },
        unitStoreById: { 5: { id: 5, parentStoreId: null } },
      });

      const adminScope = await getAccountScope(prisma, 1);
      const userScope = await getAccountScope(prisma, 2);

      expect(prisma.deliveryman.findUnique).not.toHaveBeenCalled();
      expect(adminScope?.deliverymanOnly).toBeUndefined();
      expect(userScope?.deliverymanOnly).toBeUndefined();
    });
  });

  describe("orderScopeWhere()", () => {
    const baseScope = {
      accountId: 1,
      role: "branch" as const,
      unitStoreId: 5,
      rootStoreId: 5,
      visibleUnitIds: [5],
    };

    test("Should filter by deliverymanId for a deliverymanOnly scope", () => {
      expect(
        orderScopeWhere({
          ...baseScope,
          visibleUnitIds: [],
          deliverymanOnly: true,
          deliverymanId: 8,
        }),
      ).toEqual({ deliverymanId: 8 });
    });

    test("Should match nothing for a deliverymanOnly scope without linked deliveryman", () => {
      expect(
        orderScopeWhere({
          ...baseScope,
          visibleUnitIds: [],
          deliverymanOnly: true,
          deliverymanId: null,
        }),
      ).toEqual({ deliverymanId: -1 });
    });

    test("Should filter by visibleUnitIds for store scopes", () => {
      expect(orderScopeWhere({ ...baseScope, visibleUnitIds: [5, 6] })).toEqual({
        unitStoreId: { in: [5, 6] },
      });
    });

    test("Should return undefined when there is no scope or no visible units", () => {
      expect(orderScopeWhere(null)).toBeUndefined();
      expect(orderScopeWhere({ ...baseScope, visibleUnitIds: [] })).toBeUndefined();
    });
  });
});
