import { ActorContext } from "../../models/actor-context";
import { Vehicle } from "../../models/vehicle/vehicle-model";

export interface LoadVehicle {
  load(context?: ActorContext): Promise<Vehicle[]>;
}
