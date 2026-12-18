import { Vehicle } from "../../../../domain/models/vehicle/vehicle-model";

export interface LoadVehicleFilter {
  deliverymanId?: number;
}

export interface LoadVehicleRepository {
  loadAll(filter?: LoadVehicleFilter): Promise<Vehicle[]>;
}
