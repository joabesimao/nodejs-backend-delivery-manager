import { ActorContext } from "../../models/actor-context";
import { FuelRefill } from "../../models/fuel-refill/fuel-refill-model";

export interface LoadFuelRefillParams {
  vehicleId?: number;
  deliverymanId?: number;
}

export interface LoadFuelRefill {
  load(params?: LoadFuelRefillParams, context?: ActorContext): Promise<FuelRefill[]>;
}
