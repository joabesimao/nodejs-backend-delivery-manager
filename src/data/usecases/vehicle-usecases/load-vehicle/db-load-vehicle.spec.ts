import { DbLoadVehicle } from "./db-load-vehicle";
import { LoadVehicleRepository } from "../../../protocols/db/vehicle/load-vehicle";
import { makeFakeScope } from "../../../../test/chat-fixtures";
import { Vehicle } from "../../../../domain/models/vehicle/vehicle-model";

interface SutTypes {
  sut: DbLoadVehicle;
  loadVehicleRepositoryStub: LoadVehicleRepository;
  loadAccountScopeRepositoryStub: { loadScope: jest.Mock };
}

const makeVehicles = (): Vehicle[] => [
  { id: 1, plate: "ABC1D23", model: "any_model", brand: "any_brand", deliverymanId: 1 },
];

const makeLoadVehicleRepository = (): LoadVehicleRepository => {
  class LoadVehicleRepositoryStub implements LoadVehicleRepository {
    async loadAll(): Promise<Vehicle[]> {
      return await new Promise((resolve) => resolve(makeVehicles()));
    }
  }
  return new LoadVehicleRepositoryStub();
};

const makeSut = (): SutTypes => {
  const loadVehicleRepositoryStub = makeLoadVehicleRepository();
  const loadAccountScopeRepositoryStub = { loadScope: jest.fn().mockResolvedValue(makeFakeScope()) };
  const sut = new DbLoadVehicle(loadVehicleRepositoryStub, loadAccountScopeRepositoryStub);
  return {
    sut,
    loadVehicleRepositoryStub,
    loadAccountScopeRepositoryStub,
  };
};

describe("DbLoadVehicle Usecase", () => {
  test("Should call LoadVehicleRepository", async () => {
    const { sut, loadVehicleRepositoryStub } = makeSut();
    const loadSpy = jest.spyOn(loadVehicleRepositoryStub, "loadAll");
    await sut.load();
    expect(loadSpy).toHaveBeenCalledWith();
  });

  test("Should not query the scope without actor", async () => {
    const { sut, loadAccountScopeRepositoryStub } = makeSut();
    await sut.load();
    expect(loadAccountScopeRepositoryStub.loadScope).not.toHaveBeenCalled();
  });

  test("Should not filter vehicles for a non deliveryman actor", async () => {
    const { sut, loadVehicleRepositoryStub } = makeSut();
    const loadSpy = jest.spyOn(loadVehicleRepositoryStub, "loadAll");
    await sut.load({ actorAccountId: 1 });
    expect(loadSpy).toHaveBeenCalledWith();
  });

  test("Should filter vehicles by the deliveryman linked to the actor", async () => {
    const { sut, loadVehicleRepositoryStub, loadAccountScopeRepositoryStub } = makeSut();
    loadAccountScopeRepositoryStub.loadScope.mockResolvedValueOnce(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 })
    );
    const loadSpy = jest.spyOn(loadVehicleRepositoryStub, "loadAll");
    await sut.load({ actorAccountId: 1 });
    expect(loadSpy).toHaveBeenCalledWith({ deliverymanId: 7 });
  });

  test("Should return an empty list without calling the repository when the deliveryman has no link", async () => {
    const { sut, loadVehicleRepositoryStub, loadAccountScopeRepositoryStub } = makeSut();
    loadAccountScopeRepositoryStub.loadScope.mockResolvedValueOnce(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: null })
    );
    const loadSpy = jest.spyOn(loadVehicleRepositoryStub, "loadAll");
    expect(await sut.load({ actorAccountId: 1 })).toEqual([]);
    expect(loadSpy).not.toHaveBeenCalled();
  });

  test("Should throw if LoadVehicleRepository throws", async () => {
    const { sut, loadVehicleRepositoryStub } = makeSut();
    jest
      .spyOn(loadVehicleRepositoryStub, "loadAll")
      .mockReturnValueOnce(
        new Promise((resolve, reject) => reject(new Error()))
      );
    const promise = sut.load();
    await expect(promise).rejects.toThrow();
  });

  test("Should return a list of vehicles on success", async () => {
    const { sut } = makeSut();
    const vehicles = await sut.load();
    expect(vehicles).toEqual(makeVehicles());
  });
});
