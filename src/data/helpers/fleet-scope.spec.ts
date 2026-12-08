import { NotFoundError } from "../../domain/errors";
import { makeFakeScope } from "../../test/chat-fixtures";
import { loadFleetOwner, resolveEnforcedDeliverymanId, resolveFleetOwner } from "./fleet-scope";

const makeRepositories = (scope: ReturnType<typeof makeFakeScope> | null) => ({
  scopeRepository: { loadScope: jest.fn().mockResolvedValue(scope) },
  vehicleRepository: { loadById: jest.fn() },
});

describe("resolveFleetOwner", () => {
  test("Should be unrestricted without scope", () => {
    expect(resolveFleetOwner(null)).toEqual({ restricted: false });
  });

  test("Should be unrestricted for non deliveryman scopes", () => {
    expect(resolveFleetOwner(makeFakeScope())).toEqual({ restricted: false });
  });

  test("Should restrict a deliveryman to the linked deliverymanId", () => {
    expect(resolveFleetOwner(makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 }))).toEqual({
      restricted: true,
      deliverymanId: 7,
    });
  });

  test("Should restrict a deliveryman without link to a null deliverymanId", () => {
    expect(resolveFleetOwner(makeFakeScope({ deliverymanOnly: true, deliverymanId: null }))).toEqual({
      restricted: true,
      deliverymanId: null,
    });
  });
});

describe("loadFleetOwner", () => {
  test("Should not query the scope without actorAccountId", async () => {
    const { scopeRepository } = makeRepositories(null);
    expect(await loadFleetOwner(scopeRepository)).toEqual({ restricted: false });
    expect(scopeRepository.loadScope).not.toHaveBeenCalled();
  });

  test("Should resolve the owner from the actor scope", async () => {
    const { scopeRepository } = makeRepositories(makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 }));
    expect(await loadFleetOwner(scopeRepository, { actorAccountId: 1 })).toEqual({
      restricted: true,
      deliverymanId: 7,
    });
    expect(scopeRepository.loadScope).toHaveBeenCalledWith(1);
  });
});

describe("resolveEnforcedDeliverymanId", () => {
  test("Should return undefined without querying the vehicle when unrestricted", async () => {
    const { scopeRepository, vehicleRepository } = makeRepositories(makeFakeScope());
    const result = await resolveEnforcedDeliverymanId(scopeRepository, vehicleRepository, 3, { actorAccountId: 1 });
    expect(result).toBeUndefined();
    expect(vehicleRepository.loadById).not.toHaveBeenCalled();
  });

  test("Should return the linked deliverymanId when the vehicle is owned", async () => {
    const { scopeRepository, vehicleRepository } = makeRepositories(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 })
    );
    vehicleRepository.loadById.mockResolvedValue({ id: 3, plate: "A", model: "m", deliverymanId: 7 });
    const result = await resolveEnforcedDeliverymanId(scopeRepository, vehicleRepository, 3, { actorAccountId: 1 });
    expect(result).toBe(7);
    expect(vehicleRepository.loadById).toHaveBeenCalledWith(3);
  });

  test("Should throw NotFoundError when the vehicle belongs to another deliveryman", async () => {
    const { scopeRepository, vehicleRepository } = makeRepositories(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 })
    );
    vehicleRepository.loadById.mockResolvedValue({ id: 3, plate: "A", model: "m", deliverymanId: 8 });
    await expect(
      resolveEnforcedDeliverymanId(scopeRepository, vehicleRepository, 3, { actorAccountId: 1 })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  test("Should throw NotFoundError when the vehicle does not exist", async () => {
    const { scopeRepository, vehicleRepository } = makeRepositories(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 })
    );
    vehicleRepository.loadById.mockResolvedValue(null);
    await expect(
      resolveEnforcedDeliverymanId(scopeRepository, vehicleRepository, 3, { actorAccountId: 1 })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  test("Should throw NotFoundError without querying the vehicle when there is no link", async () => {
    const { scopeRepository, vehicleRepository } = makeRepositories(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: null })
    );
    await expect(
      resolveEnforcedDeliverymanId(scopeRepository, vehicleRepository, 3, { actorAccountId: 1 })
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(vehicleRepository.loadById).not.toHaveBeenCalled();
  });
});
