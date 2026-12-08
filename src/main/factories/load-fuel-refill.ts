import { Controller } from "../../presentation/protocols/controller";
import { DbLoadFuelRefill } from "../../data/usecases/fuel-refill-usecases/load-fuel-refill/db-load-fuel-refill";
import { LoadFuelRefillController } from "../../presentation/controllers/fuel-refill-controllers/load-fuel-refill/load-fuel-refill";
import { makeAccountScopeRepository, makeFuelRefillRepository } from "./repositories";

export const makeLoadFuelRefillController = (): Controller => {
  const fuelRefillRepository = makeFuelRefillRepository();
  const loadFuelRefill = new DbLoadFuelRefill(fuelRefillRepository, makeAccountScopeRepository());
  return new LoadFuelRefillController(loadFuelRefill);
};
