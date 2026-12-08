import { FuelRefill } from "../../../../domain/models/fuel-refill/fuel-refill-model";
import { LoadFuelRefillParams } from "../../../../domain/usecases/fuel-refill/load-fuel-refill";

export type LoadFuelRefillRepositoryParams = LoadFuelRefillParams & { vehicleDeliverymanId?: number };

export interface LoadFuelRefillRepository {
  loadAll(params?: LoadFuelRefillRepositoryParams): Promise<FuelRefill[]>;
}
