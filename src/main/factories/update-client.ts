import { DbUpdateClient } from "../../data/usecases/client-usecases/update-client/db-update-client";
import { UpdateClientController } from "../../presentation/controllers/client-controllers/update-client/update-client-controller";
import { Controller } from "../../presentation/protocols/controller";
import { makeClientRepository } from "./repositories";
import { makeUpdateClientValidation } from "./update-client-validation";

export const makeUpdateClientController = (): Controller => {
  const updateClientRepository = makeClientRepository();
  const updateClient = new DbUpdateClient(updateClientRepository);
  const clientsController = new UpdateClientController(updateClient, makeUpdateClientValidation());
  return clientsController;
};
