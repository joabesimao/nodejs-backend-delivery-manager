import { Deliveryman } from "../../../../domain/models/deliveryman/deliveryman-model";
import {
  AddDeliveryman,
  AddDeliverymanModel,
} from "../../../../domain/usecases/deliveryman/add-deliveryman";
import { LoadAccountByIdRepository } from "../../../protocols/db/account/load-account-by-id-repository";
import { AddDeliverymanRepository } from "../../../protocols/db/deliveryman/add-deliveryman";
import { FindDeliverymanByAccountIdRepository } from "../../../protocols/db/deliveryman/find-deliveryman-by-account-id";
import { assertDeliverymanAccount } from "../assert-deliveryman-account";

export class DbAddDeliveryman implements AddDeliveryman {
  constructor(
    private readonly addDeliverymanRepository: AddDeliverymanRepository,
    private readonly loadAccountByIdRepository: LoadAccountByIdRepository,
    private readonly findDeliverymanByAccountIdRepository: FindDeliverymanByAccountIdRepository,
  ) {}

  async add(deliveryman: AddDeliverymanModel): Promise<Deliveryman> {
    await assertDeliverymanAccount(
      this.loadAccountByIdRepository,
      this.findDeliverymanByAccountIdRepository,
      deliveryman.accountId,
    );
    return await this.addDeliverymanRepository.add(deliveryman);
  }
}
