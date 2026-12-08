import { Prisma, PrismaClient } from "@prisma/client";
import { AccountScope } from "../../../../domain/models/store/account-scope";


const uniqueNumbers = (values: number[]): number[] =>
  Array.from(
    new Set(values.filter((value) => Number.isFinite(value) && value > 0)),
  );

export const resolveRootStoreId = async (
  prisma: PrismaClient,
  startUnitStoreId: number,
): Promise<number> => {
  let current = await prisma.unitStore.findUnique({
    where: { id: startUnitStoreId },
    select: { id: true, parentStoreId: true },
  });

  while (current?.parentStoreId) {
    current = await prisma.unitStore.findUnique({
      where: { id: current.parentStoreId },
      select: { id: true, parentStoreId: true },
    });
  }

  return current?.id ?? startUnitStoreId;
};

export const listDescendantUnitIds = async (
  prisma: PrismaClient,
  rootUnitStoreId: number,
): Promise<number[]> => {
  const visited = new Set<number>();
  const queue: number[] = [rootUnitStoreId];

  while (queue.length > 0) {
    const currentId = queue.shift();

    if (visited.has(currentId)) {
      continue;
    }

    visited.add(currentId);

    const children = await prisma.unitStore.findMany({
      where: { parentStoreId: currentId },
      select: { id: true },
    });

    for (const child of children) {
      if (!visited.has(child.id)) {
        queue.push(child.id);
      }
    }
  }

  return Array.from(visited);
};

const loadDeliverymanScope = async (
  prisma: PrismaClient,
  accountId: number,
): Promise<Pick<AccountScope, "deliverymanOnly" | "deliverymanId">> => {
  const deliveryman = await prisma.deliveryman.findUnique({
    where: { accountId },
    select: { id: true },
  });

  return { deliverymanOnly: true, deliverymanId: deliveryman?.id ?? null };
};

export const getAccountScope = async (
  prisma: PrismaClient,
  accountId: number,
): Promise<AccountScope | null> => {
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: {
      id: true,
      role: true,
      unitStoreId: true,
    },
  });

  if (!account) {
    return null;
  }

  const normalizedRole = account.role === "admin" ? "principal" : "branch";

  const deliverymanScope =
    account.role === "entregador"
      ? await loadDeliverymanScope(prisma, account.id)
      : {};

  if (!account.unitStoreId) {
    return {
      accountId: account.id,
      role: normalizedRole,
      unitStoreId: null,
      rootStoreId: null,
      visibleUnitIds: [],
      ...deliverymanScope,
    };
  }

  const rootStoreId = await resolveRootStoreId(prisma, account.unitStoreId);

  const visibleUnitIds =
    normalizedRole === "principal"
      ? await listDescendantUnitIds(prisma, rootStoreId)
      : [account.unitStoreId];

  return {
    accountId: account.id,
    role: normalizedRole,
    unitStoreId: account.unitStoreId,
    rootStoreId,
    visibleUnitIds: uniqueNumbers(visibleUnitIds),
    ...deliverymanScope,
  };
};

const NO_DELIVERYMAN_ID = -1;

export const orderScopeWhere = (
  scope: AccountScope | null,
): Prisma.OrderDeliveryWhereInput | undefined => {
  if (scope?.deliverymanOnly) {
    return { deliverymanId: scope.deliverymanId ?? NO_DELIVERYMAN_ID };
  }

  if (scope && scope.visibleUnitIds.length > 0) {
    return { unitStoreId: { in: scope.visibleUnitIds } };
  }

  return undefined;
};
