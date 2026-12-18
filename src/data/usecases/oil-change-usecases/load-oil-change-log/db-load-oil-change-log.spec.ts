import { DbLoadOilChangeLog } from "./db-load-oil-change-log";
import { LoadOilChangeLogRepository } from "../../../protocols/db/oil-change/load-oil-change-log";
import { makeFakeScope } from "../../../../test/chat-fixtures";
import { OilChangeLog } from "../../../../domain/models/oil-change/oil-change-log-model";

interface SutTypes {
  sut: DbLoadOilChangeLog;
  loadAccountScopeRepositoryStub: { loadScope: jest.Mock };
  loadOilChangeLogRepositoryStub: LoadOilChangeLogRepository;
}

const makeFakeLogs = (): OilChangeLog[] => [
  {
    id: 1,
    vehicleId: 1,
    deliverymanId: 1,
    km: 1000,
    nextChangeKm: 1800,
    changeDate: new Date("2026-09-23T00:00:00.000Z"),
    createdAt: new Date("2026-09-23T00:00:00.000Z"),
  },
];

const makeLoadOilChangeLogRepositoryStub = (): LoadOilChangeLogRepository => {
  class LoadOilChangeLogRepositoryStub implements LoadOilChangeLogRepository {
    async loadAll(params?: any): Promise<OilChangeLog[]> {
      return await new Promise((resolve) => resolve(makeFakeLogs()));
    }
  }
  return new LoadOilChangeLogRepositoryStub();
};

const makeSut = (): SutTypes => {
  const loadOilChangeLogRepositoryStub = makeLoadOilChangeLogRepositoryStub();
  const loadAccountScopeRepositoryStub = { loadScope: jest.fn().mockResolvedValue(makeFakeScope()) };
  const sut = new DbLoadOilChangeLog(loadOilChangeLogRepositoryStub, loadAccountScopeRepositoryStub);
  return { sut, loadOilChangeLogRepositoryStub, loadAccountScopeRepositoryStub };
};

describe("DbLoadOilChangeLog Usecase", () => {
  test("Should call LoadOilChangeLogRepository with correct params", async () => {
    const { sut, loadOilChangeLogRepositoryStub } = makeSut();
    const loadSpy = jest.spyOn(loadOilChangeLogRepositoryStub, "loadAll");
    await sut.load({ vehicleId: 1 });
    expect(loadSpy).toHaveBeenCalledWith({ vehicleId: 1 });
  });

  test("Should not query the scope without actor", async () => {
    const { sut, loadAccountScopeRepositoryStub } = makeSut();
    await sut.load({ vehicleId: 1 });
    expect(loadAccountScopeRepositoryStub.loadScope).not.toHaveBeenCalled();
  });

  test("Should not add the owner filter for a non deliveryman actor", async () => {
    const { sut, loadOilChangeLogRepositoryStub } = makeSut();
    const loadSpy = jest.spyOn(loadOilChangeLogRepositoryStub, "loadAll");
    await sut.load({ vehicleId: 1 }, { actorAccountId: 1 });
    expect(loadSpy).toHaveBeenCalledWith({ vehicleId: 1 });
  });

  test("Should combine the query filters with the owner filter for a deliveryman", async () => {
    const { sut, loadOilChangeLogRepositoryStub, loadAccountScopeRepositoryStub } = makeSut();
    loadAccountScopeRepositoryStub.loadScope.mockResolvedValueOnce(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: 7 })
    );
    const loadSpy = jest.spyOn(loadOilChangeLogRepositoryStub, "loadAll");
    await sut.load({ vehicleId: 1, deliverymanId: 9 }, { actorAccountId: 1 });
    expect(loadSpy).toHaveBeenCalledWith({ vehicleId: 1, deliverymanId: 9, vehicleDeliverymanId: 7 });
  });

  test("Should return an empty list without calling the repository when the deliveryman has no link", async () => {
    const { sut, loadOilChangeLogRepositoryStub, loadAccountScopeRepositoryStub } = makeSut();
    loadAccountScopeRepositoryStub.loadScope.mockResolvedValueOnce(
      makeFakeScope({ deliverymanOnly: true, deliverymanId: null })
    );
    const loadSpy = jest.spyOn(loadOilChangeLogRepositoryStub, "loadAll");
    expect(await sut.load({}, { actorAccountId: 1 })).toEqual([]);
    expect(loadSpy).not.toHaveBeenCalled();
  });

  test("Should throw if LoadOilChangeLogRepository throws", async () => {
    const { sut, loadOilChangeLogRepositoryStub } = makeSut();
    jest
      .spyOn(loadOilChangeLogRepositoryStub, "loadAll")
      .mockReturnValueOnce(new Promise((resolve, reject) => reject(new Error())));
    const promise = sut.load();
    await expect(promise).rejects.toThrow();
  });

  test("Should return a list of logs on success", async () => {
    const { sut } = makeSut();
    const logs = await sut.load();
    expect(logs).toEqual(makeFakeLogs());
  });
});
