import { Deliveryman } from "../../../../domain/models/deliveryman/deliveryman-model";
import { UpdateDeliveryman, UpdateDeliverymanModel } from "../../../../domain/usecases/deliveryman/update-deliveryman";
import { LoadAccountByIdRepository } from "../../../protocols/db/account/load-account-by-id-repository";
import { FindDeliverymanByAccountIdRepository } from "../../../protocols/db/deliveryman/find-deliveryman-by-account-id";
import { UpdateDeliverymanRepository } from "../../../protocols/db/deliveryman/update-deliveryman";
import { assertDeliverymanAccount } from "../assert-deliveryman-account";

export class DbUpdateDeliveryman implements UpdateDeliveryman {
  constructor(
    private readonly updateDeliverymanRepository: UpdateDeliverymanRepository,
    private readonly loadAccountByIdRepository: LoadAccountByIdRepository,
    private readonly findDeliverymanByAccountIdRepository: FindDeliverymanByAccountIdRepository,
  ) {}

  async update(id: number, data: UpdateDeliverymanModel): Promise<Deliveryman> {
    await assertDeliverymanAccount(
      this.loadAccountByIdRepository,
      this.findDeliverymanByAccountIdRepository,
      data.accountId,
      id,
    );
    return await this.updateDeliverymanRepository.update(id, data);
  }
}
