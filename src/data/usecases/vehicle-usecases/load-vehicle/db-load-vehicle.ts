import { ActorContext } from "../../../../domain/models/actor-context";
import { Vehicle } from "../../../../domain/models/vehicle/vehicle-model";
import { LoadVehicle } from "../../../../domain/usecases/vehicle/load-vehicle";
import { loadFleetOwner } from "../../../helpers/fleet-scope";
import { LoadAccountScopeRepository } from "../../../protocols/db/account/load-account-scope-repository";
import { LoadVehicleRepository } from "../../../protocols/db/vehicle/load-vehicle";

export class DbLoadVehicle implements LoadVehicle {
  constructor(
    private readonly loadVehicleRepository: LoadVehicleRepository,
    private readonly loadAccountScopeRepository: LoadAccountScopeRepository
  ) {}

  async load(context?: ActorContext): Promise<Vehicle[]> {
    const owner = await loadFleetOwner(this.loadAccountScopeRepository, context);
    if (!owner.restricted) {
      return await this.loadVehicleRepository.loadAll();
    }
    if (owner.deliverymanId === null) {
      return [];
    }
    return await this.loadVehicleRepository.loadAll({ deliverymanId: owner.deliverymanId });
  }
}
