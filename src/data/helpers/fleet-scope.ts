import { NotFoundError } from "../../domain/errors";
import { ActorContext } from "../../domain/models/actor-context";
import { AccountScope } from "../../domain/models/store/account-scope";
import { LoadAccountScopeRepository } from "../protocols/db/account/load-account-scope-repository";
import { LoadVehicleByIdRepository } from "../protocols/db/vehicle/load-vehicle-by-id";

export type FleetOwner = { restricted: false } | { restricted: true; deliverymanId: number | null };

export const resolveFleetOwner = (scope: AccountScope | null): FleetOwner =>
  scope?.deliverymanOnly ? { restricted: true, deliverymanId: scope.deliverymanId ?? null } : { restricted: false };

export const loadFleetOwner = async (
  loadAccountScopeRepository: LoadAccountScopeRepository,
  context?: ActorContext
): Promise<FleetOwner> => {
  if (!context?.actorAccountId) {
    return { restricted: false };
  }
  return resolveFleetOwner(await loadAccountScopeRepository.loadScope(context.actorAccountId));
};

export const resolveEnforcedDeliverymanId = async (
  loadAccountScopeRepository: LoadAccountScopeRepository,
  loadVehicleByIdRepository: LoadVehicleByIdRepository,
  vehicleId: number,
  context?: ActorContext
): Promise<number | undefined> => {
  const owner = await loadFleetOwner(loadAccountScopeRepository, context);
  if (!owner.restricted) {
    return undefined;
  }
  const vehicle = owner.deliverymanId === null ? null : await loadVehicleByIdRepository.loadById(vehicleId);
  if (owner.deliverymanId === null || vehicle?.deliverymanId !== owner.deliverymanId) {
    throw new NotFoundError();
  }
  return owner.deliverymanId;
};
