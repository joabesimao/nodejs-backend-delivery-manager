import { DbAddDeliveryman } from "../../data/usecases/deliveryman-usecases/add-deliveryman/db-add-deliveryman";
import { AddDeliverymanController } from "../../presentation/controllers/deliveryman-controllers/add-deliveryman/add-deliveryman";
import { Controller } from "../../presentation/protocols/controller";
import { makeAddDeliverymanValidation } from "./add-deliveryman-validation";
import { makeAccountRepository, makeDeliverymanRepository } from "./repositories";

export const makeAddDeliverymanController = (): Controller => {
  const deliverymanRepository = makeDeliverymanRepository();
  const addDeliveryman = new DbAddDeliveryman(deliverymanRepository, makeAccountRepository(), deliverymanRepository);
  const validation = makeAddDeliverymanValidation();
  return new AddDeliverymanController(addDeliveryman, validation);
};
