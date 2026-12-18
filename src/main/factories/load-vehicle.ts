import { Controller } from "../../presentation/protocols/controller";
import { DbLoadVehicle } from "../../data/usecases/vehicle-usecases/load-vehicle/db-load-vehicle";
import { LoadVehicleController } from "../../presentation/controllers/vehicle-controllers/load-vehicle/load-vehicle";
import { makeAccountScopeRepository, makeVehicleRepository } from "./repositories";

export const makeLoadVehicleController = (): Controller => {
  const vehicleRepository = makeVehicleRepository();
  const loadVehicle = new DbLoadVehicle(vehicleRepository, makeAccountScopeRepository());
  return new LoadVehicleController(loadVehicle);
};
