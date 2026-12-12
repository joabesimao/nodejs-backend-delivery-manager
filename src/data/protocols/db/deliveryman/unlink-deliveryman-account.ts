export interface UnlinkDeliverymanAccountRepository {
  unlinkAccount(accountId: number): Promise<void>;
}
