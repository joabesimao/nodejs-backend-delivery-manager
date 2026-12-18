export interface AccountScope {
  accountId: number;
  role: "principal" | "branch";
  unitStoreId: number | null;
  rootStoreId: number | null;
  visibleUnitIds: number[];
  deliverymanOnly?: boolean;
  deliverymanId?: number | null;
}
