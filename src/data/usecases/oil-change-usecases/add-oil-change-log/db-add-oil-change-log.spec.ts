import { DbAddOilChangeLog } from "./db-add-oil-change-log";
import { AddOilChangeLogRepository } from "../../../protocols/db/oil-change/add-oil-change-log";
import { LoadOilChangeLogRepository } from "../../../protocols/db/oil-change/load-oil-change-log";
import { LoadOilChangeConfigRepository } from "../../../protocols/db/oil-change/load-oil-change-config";
import { OilChangeLog } from "../../../../domain/models/oil-change/oil-change-log-model";
import { OilChangeConfig } from "../../../../domain/models/oil-change/oil-change-config-model";
import { AddOilChangeLogModel } from "../../../../domain/usecases/oil-change/add-oil-change-log";
import { KM_OUT_OF_ORDER_MESSAGE } from "../../../helpers/km-sequence";
import { InvalidKmError, NotFoundError } from "../../../../domain/errors";
import { makeFakeScope } from "../../../../test/chat-fixtures";

interface SutTypes {
  sut: DbAddOilChangeLog;
  loadAccountScopeRepositoryStub: { loadScope: jest.Mock };
  loadVehicleByIdRepositoryStub: { loadById: jest.Mock };
  loadOilChangeConfigRepositoryStub: LoadOilChangeConfigRepository;
  loadOilChangeLogRepositoryStub: LoadOilChangeLogRepository;
  addOilChangeLogRepositoryStub: AddOilChangeLogRepository;
}

const makeFakeConfig = (): OilChangeConfig => ({
  id: 1,
  intervalKm: 800,
  updatedAt: new Date("2026-09-23T00:00:00.000Z"),
});

const makeFakeOilChangeLog = (): OilChangeLog => ({
  id: 1,
  vehicleId: 1,
  deliverymanId: 1,
  km: 1000,
  nextChangeKm: 1800,
  changeDate: new Date("2026-09-23T00:00:00.000Z"),
  createdAt: new Date("2026-09-23T00:00:00.000Z"),
});

const makeAddOilChangeLogModel = (): AddOilChangeLogModel => ({
  vehicleId: 1,
  deliverymanId: 1,
  km: 1000,
  changeDate: new Date("2026-09-23T00:00:00.000Z"),
});

const makeLoadOilChangeConfigRepositoryStub = (): LoadOilChangeConfigRepository => {
  class LoadOilChangeConfigRepositoryStub implements LoadOilChangeConfigRepository {
    async load(): Promise<OilChangeConfig> {
      return await new Promise((resolve) => resolve(makeFakeConfig()));
    }
  }
  return new LoadOilChangeConfigRepositoryStub();
};

const makeExisting = (id: number, km: number, date: string): OilChangeLog => ({
  ...makeFakeOilChangeLog(),
  id,
  km,
  changeDate: new Date(date),
});

const makeLoadOilChangeLogRepositoryStub = (): LoadOilChangeLogRepository => {
  class LoadOilChangeLogRepositoryStub implements LoadOilChangeLogRepository {
    async loadAll(): Promise<OilChangeLog[]> {
      return await new Promise((resolve) => resolve([]));
    }
  }
  return new LoadOilChangeLogRepositoryStub();
};

const makeAddOilChangeLogRepositoryStub = (): AddOilChangeLogRepository => {
  class AddOilChangeLogRepositoryStub implements AddOilChangeLogRepository {
    async add(data: any): Promise<OilChangeLog> {
      return await new Promise((resolve) => resolve(makeFakeOilChangeLog()));
    }
  }
  return new AddOilChangeLogRepositoryStub();
};

const makeSut = (): SutTypes => {
  const loadOilChangeConfigRepositoryStub = makeLoadOilChangeConfigRepositoryStub();
  const loadOilChangeLogRepositoryStub = makeLoadOilChangeLogRepositoryStub();
  const addOilChangeLogRepositoryStub = makeAddOilChangeLogRepositoryStub();
  const loadAccountScopeRepositoryStub = { loadScope: jest.fn().mockResolvedValue(makeFakeScope()) };
  const loadVehicleByIdRepositoryStub = { loadById: jest.fn() };
  const sut = new DbAddOilChangeLog(
    loadOilChangeConfigRepositoryStub,
    loadOilChangeLogRepositoryStub,
    addOilChangeLogRepositoryStub,
    loadAccountScopeRepositoryStub,
    loadVehicleByIdRepositoryStub
  );
  return {
    sut,
    loadAccountScopeRepositoryStub,
    loadVehicleByIdRepositoryStub,
    loadOilChangeConfigRepositoryStub,
    loadOilChangeLogRepositoryStub,
    addOilChangeLogRepositoryStub,
  };
};

describe("DbAddOilChangeLog Usecase", () => {
  test("Should load the logs of the same vehicle", async () => {
    const { sut, loadOilChangeLogRepositoryStub } = makeSut();
    const loadSpy = jest.spyOn(loadOilChangeLogRepositoryStub, "loadAll");
    await sut.add(makeAddOilChangeLogModel());
    expect(loadSpy).toHaveBeenCalledWith({ vehicleId: 1 });
  });

  test("Should throw the default InvalidKmError if km is not greater than the last log", async () => {
    const { sut, loadOilChangeLogRepositoryStub } = makeSut();
    jest.spyOn(loadOilChangeLogRepositoryStub, "loadAll").mockResolvedValueOnce([makeExisting(5, 1000, "2026-09-20")]);
    const promise = sut.add(makeAddOilChangeLogModel());
    await expect(promise).rejects.toEqual(new InvalidKmError());
  });

  test("Should throw an out-of-order InvalidKmError if a backdated km is not lower than the next log", async () => {
    const { sut, loadOilChangeLogRepositoryStub } = makeSut();
    jest
      .spyOn(loadOilChangeLogRepositoryStub, "loadAll")
      .mockResolvedValueOnce([makeExisting(6, 1000, "2026-09-30"), makeExisting(5, 800, "2026-09-10")]);
    const promise = sut.add(makeAddOilChangeLogModel());
    await expect(promise).rejects.toEqual(new InvalidKmError(KM_OUT_OF_ORDER_MESSAGE));
  });

  test("Should accept a backdated log that fits between its neighbors", async () => {
    const { sut, loadOilChangeLogRepositoryStub, addOilChangeLogRepositoryStub } = makeSut();
    jest
      .spyOn(loadOilChangeLogRepositoryStub, "loadAll")
      .mockResolvedValueOnce([makeExisting(6, 1500, "2026-09-30"), makeExisting(5, 800, "2026-09-10")]);
    const addSpy = jest.spyOn(addOilChangeLogRepositoryStub, "add");
    await sut.add(makeAddOilChangeLogModel());
    expect(addSpy).toHaveBeenCalled();
  });

  test("Should compute nextChangeKm using the configured interval", async () => {
    const { sut, addOilChangeLogRepositoryStub } = makeSut();
    const addSpy = jest.spyOn(addOilChangeLogRepositoryStub, "add");
    await sut.add(makeAddOilChangeLogModel());
    expect(addSpy).toHaveBeenCalledWith({
      ...makeAddOilChangeLogModel(),
      nextChangeKm: 1800,
    });
  });

  test("Should throw if AddOilChangeLogRepository throws", async () => {
    const { sut, addOilChangeLogRepositoryStub } = makeSut();
    jest
      .spyOn(addOilChangeLogRepositoryStub, "add")
      .mockReturnValueOnce(new Promise((resolve, reject) => reject(new Error())));
    const promise = sut.add(makeAddOilChangeLogModel());
    await expect(promise).rejects.toThrow();
  });

  test("Should return an OilChangeLog on success", async () => {
    const { sut } = makeSut();
    const log = await sut.add(makeAddOilChangeLogModel());
    expect(log).toEqual(makeFakeOilChangeLog());
  });

  describe("deliveryman scope", () => {
    const actor = { actorAccountId: 1 };
    const makeDeliverymanSut = (vehicleDeliverymanId: number | null | undefined, linkedId: number | null = 7) => {
      const made = makeSut();
      made.loadAccountScopeRepositoryStub.loadScope.mockResolvedValue(
        makeFakeScope({ deliverymanOnly: true, deliverymanId: linkedId })
      );
      made.loadVehicleByIdRepositoryStub.loadById.mockResolvedValue(
        vehicleDeliverymanId === null ? null : { id: 1, plate: "ABC1D23", model: "m", deliverymanId: vehicleDeliverymanId }
      );
      return made;
    };

    test("Should force the linked deliverymanId over the one in the body", async () => {
      const { sut, addOilChangeLogRepositoryStub } = makeDeliverymanSut(7);
      const addSpy = jest.spyOn(addOilChangeLogRepositoryStub, "add");
      await sut.add({ ...makeAddOilChangeLogModel(), deliverymanId: 99 }, actor);
      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ deliverymanId: 7 }));
    });

    test.each([
      ["another deliveryman", 8, 7],
      ["a missing vehicle", null, 7],
      ["a deliveryman without link", 7, null],
    ])("Should throw NotFoundError and touch nothing for %s", async (_label, vehicleDeliverymanId, linkedId) => {
      const { sut, loadOilChangeLogRepositoryStub, addOilChangeLogRepositoryStub } = makeDeliverymanSut(vehicleDeliverymanId, linkedId);
      const loadSpy = jest.spyOn(loadOilChangeLogRepositoryStub, "loadAll");
      const addSpy = jest.spyOn(addOilChangeLogRepositoryStub, "add");
      await expect(sut.add(makeAddOilChangeLogModel(), actor)).rejects.toBeInstanceOf(NotFoundError);
      expect(loadSpy).not.toHaveBeenCalled();
      expect(addSpy).not.toHaveBeenCalled();
    });
  });

  test("Should not query the scope or the vehicle without actor", async () => {
    const { sut, loadAccountScopeRepositoryStub, loadVehicleByIdRepositoryStub } = makeSut();
    await sut.add(makeAddOilChangeLogModel());
    expect(loadAccountScopeRepositoryStub.loadScope).not.toHaveBeenCalled();
    expect(loadVehicleByIdRepositoryStub.loadById).not.toHaveBeenCalled();
  });

  test("Should keep the body deliverymanId and skip the vehicle query for a non deliveryman actor", async () => {
    const { sut, addOilChangeLogRepositoryStub, loadVehicleByIdRepositoryStub } = makeSut();
    const addSpy = jest.spyOn(addOilChangeLogRepositoryStub, "add");
    await sut.add({ ...makeAddOilChangeLogModel(), deliverymanId: 99 }, { actorAccountId: 1 });
    expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ deliverymanId: 99 }));
    expect(loadVehicleByIdRepositoryStub.loadById).not.toHaveBeenCalled();
  });
});
