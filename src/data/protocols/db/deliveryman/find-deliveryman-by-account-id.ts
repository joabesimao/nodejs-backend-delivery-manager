export interface FindDeliverymanByAccountIdRepository {
  findByAccountId(accountId: number): Promise<{ id: number } | null>;
}
