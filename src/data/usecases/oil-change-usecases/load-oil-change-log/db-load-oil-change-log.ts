import { ActorContext } from "../../../../domain/models/actor-context";
import { OilChangeLog } from "../../../../domain/models/oil-change/oil-change-log-model";
import { LoadOilChangeLog, LoadOilChangeLogParams } from "../../../../domain/usecases/oil-change/load-oil-change-log";
import { loadFleetOwner } from "../../../helpers/fleet-scope";
import { LoadAccountScopeRepository } from "../../../protocols/db/account/load-account-scope-repository";
import { LoadOilChangeLogRepository } from "../../../protocols/db/oil-change/load-oil-change-log";

export class DbLoadOilChangeLog implements LoadOilChangeLog {
  constructor(
    private readonly loadOilChangeLogRepository: LoadOilChangeLogRepository,
    private readonly loadAccountScopeRepository: LoadAccountScopeRepository
  ) {}

  async load(params?: LoadOilChangeLogParams, context?: ActorContext): Promise<OilChangeLog[]> {
    const owner = await loadFleetOwner(this.loadAccountScopeRepository, context);
    if (!owner.restricted) {
      return await this.loadOilChangeLogRepository.loadAll(params);
    }
    if (owner.deliverymanId === null) {
      return [];
    }
    return await this.loadOilChangeLogRepository.loadAll({ ...params, vehicleDeliverymanId: owner.deliverymanId });
  }
}
