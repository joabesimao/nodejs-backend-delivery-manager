import { DbLoadFuelRefill } from "./db-load-fuel-refill";
import { LoadFuelRefillRepository } from "../../../protocols/db/fuel-refill/load-fuel-refill";
import { makeFakeScope } from "../../../../test/chat-fixtures";
import { FuelRefill } from "../../../../domain/models/fuel-refill/fuel-refill-model";

interface SutTypes {
  sut: DbLoadFuelRefill;
  loadAccountScopeRepositoryStub: { loadScope: jest.Mock };
  loadFuelRefillRepositoryStub: LoadFuelRefillRepository;
}

const makeFakeRefills = (): FuelRefill[] => [
  {
    id: 1,
    vehicleId: 1,
    deliverymanId: 1,
    km: 1000,
    liters: 20,
    totalValue: 150,
    refillDate: new Date("2026-09-23T00:00:00.000Z"),
    createdAt: new Date("2026-09-23T00:00:00.000Z"),
  },
];

const makeLoadFuelRefillRepositoryStub = (): LoadFuelRefillRepository => {
  class LoadFuelRefillRepositoryStub implements LoadFuelRefillRepository {
    async loadAll(params?: any): Promise<FuelRefill[]> {
      return await new Promise((resolve) => resolve(makeFakeRefills()));
    }
  }
  return new LoadFuelRefillRepositoryStub();
};

const makeSut = (): SutTypes => {
  const loadFuelRefillRepositoryStub = makeLoadFuelRefillRepositoryStub();
  const loadAccountScopeRepositoryStub = { loadScope: jest.fn().mockResolvedValue(makeFakeScope()) };
  const sut = new DbLoadFuelRefill(loadFuelRefillRepositoryStub, loadAccountScopeRepositoryStub);
  return { sut, loadFuelRefillRepositoryStub, loadAccountScopeRepositoryStub };
};

describe("DbLoadFuelRefill Usecase", () => {
  test("Should call LoadFuelRefillRepository with correct params", async () => {
    const { sut, loadFuelRefillRepositoryStub } = makeSut();
    const loadSpy = jest.spyOn(loadFuelRefillRepositoryStub, "loadAll");
    await sut.load({ vehicleId: 1 });
    expect(loadSpy).toHaveBeenCalledWith({ vehicleId: 1 });
  });

  test("Should not query the scope without actor", async () => {
    const { sut, loadAccountScopeRepositoryStub } = makeSut();
    await sut.load({ vehicleId: 1 });
    expect(loadAccountScopeRepositoryStub.loadScope).not.toHaveBeenCalled();
  });

  test("Should not add the owner filter for a non deliveryman actor", async () => {
    const { sut, loadFuelRefillRepositoryStub } = makeSut();
    const loadSpy = jest.spyOn(loadFuelRefillRepositoryStub, "loadAll");
    await sut.load({ vehicleId: 1 }, { actorAccountId: 1 });
    expect(loadSpy).toHaveBeenCalledWith({ vehicleId: 1 });
  });

  test("Should combine the query filters with the owner filter for a deliveryman", async () => {
    const { sut, loadFuelRefillRepositoryStub, loadAccountScopeRepositoryStub } = makeSut();
    loadAccountScopeRepositoryStub.loadScope.mockResolvedValueOnce(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 })
    );
    const loadSpy = jest.spyOn(loadFuelRefillRepositoryStub, "loadAll");
    await sut.load({ vehicleId: 1, deliverymanId: 9 }, { actorAccountId: 1 });
    expect(loadSpy).toHaveBeenCalledWith({ vehicleId: 1, deliverymanId: 9, vehicleDeliverymanId: 7 });
  });

  test("Should return an empty list without calling the repository when the deliveryman has no link", async () => {
    const { sut, loadFuelRefillRepositoryStub, loadAccountScopeRepositoryStub } = makeSut();
    loadAccountScopeRepositoryStub.loadScope.mockResolvedValueOnce(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: null })
    );
    const loadSpy = jest.spyOn(loadFuelRefillRepositoryStub, "loadAll");
    expect(await sut.load({}, { actorAccountId: 1 })).toEqual([]);
    expect(loadSpy).not.toHaveBeenCalled();
  });

  test("Should throw if LoadFuelRefillRepository throws", async () => {
    const { sut, loadFuelRefillRepositoryStub } = makeSut();
    jest
      .spyOn(loadFuelRefillRepositoryStub, "loadAll")
      .mockReturnValueOnce(new Promise((resolve, reject) => reject(new Error())));
    const promise = sut.load();
    await expect(promise).rejects.toThrow();
  });

  test("Should return a list of refills on success", async () => {
    const { sut } = makeSut();
    const refills = await sut.load();
    expect(refills).toEqual(makeFakeRefills());
  });
});
