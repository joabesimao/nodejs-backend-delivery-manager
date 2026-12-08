import { Vehicle } from "../../../../domain/models/vehicle/vehicle-model";

export interface LoadVehicleByIdRepository {
  loadById(id: number): Promise<Vehicle | null>;
}
