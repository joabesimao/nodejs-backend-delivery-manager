import {
  DeliverymanAccountInUseError,
  DeliverymanAccountNotFoundError,
  InvalidDeliverymanAccountRoleError,
} from "../../../domain/errors";
import { LoadAccountByIdRepository } from "../../protocols/db/account/load-account-by-id-repository";
import { FindDeliverymanByAccountIdRepository } from "../../protocols/db/deliveryman/find-deliveryman-by-account-id";

export const assertDeliverymanAccount = async (
  loadAccountByIdRepository: LoadAccountByIdRepository,
  findDeliverymanByAccountIdRepository: FindDeliverymanByAccountIdRepository,
  accountId: number | null | undefined,
  currentDeliverymanId?: number,
): Promise<void> => {
  if (accountId === null || accountId === undefined) return;

  const account = await loadAccountByIdRepository.loadById(accountId);
  if (!account) throw new DeliverymanAccountNotFoundError();
  if (account.role !== "entregador") throw new InvalidDeliverymanAccountRoleError();

  const linked = await findDeliverymanByAccountIdRepository.findByAccountId(accountId);
  if (linked && linked.id !== currentDeliverymanId) throw new DeliverymanAccountInUseError();
};
