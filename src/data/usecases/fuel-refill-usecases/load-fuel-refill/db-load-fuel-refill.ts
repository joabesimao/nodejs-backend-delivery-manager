import { ActorContext } from "../../../../domain/models/actor-context";
import { FuelRefill } from "../../../../domain/models/fuel-refill/fuel-refill-model";
import { LoadFuelRefill, LoadFuelRefillParams } from "../../../../domain/usecases/fuel-refill/load-fuel-refill";
import { loadFleetOwner } from "../../../helpers/fleet-scope";
import { LoadAccountScopeRepository } from "../../../protocols/db/account/load-account-scope-repository";
import { LoadFuelRefillRepository } from "../../../protocols/db/fuel-refill/load-fuel-refill";

export class DbLoadFuelRefill implements LoadFuelRefill {
  constructor(
    private readonly loadFuelRefillRepository: LoadFuelRefillRepository,
    private readonly loadAccountScopeRepository: LoadAccountScopeRepository
  ) {}

  async load(params?: LoadFuelRefillParams, context?: ActorContext): Promise<FuelRefill[]> {
    const owner = await loadFleetOwner(this.loadAccountScopeRepository, context);
    if (!owner.restricted) {
      return await this.loadFuelRefillRepository.loadAll(params);
    }
    if (owner.deliverymanId === null) {
      return [];
    }
    return await this.loadFuelRefillRepository.loadAll({ ...params, vehicleDeliverymanId: owner.deliverymanId });
  }
}
