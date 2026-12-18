import { DbUpdateDeliveryman } from "./db-update-deliveryman";
import { UpdateDeliverymanRepository } from "../../../protocols/db/deliveryman/update-deliveryman";
import { Deliveryman } from "../../../../domain/models/deliveryman/deliveryman-model";
import { LoadAccountByIdRepository } from "../../../protocols/db/account/load-account-by-id-repository";
import { FindDeliverymanByAccountIdRepository } from "../../../protocols/db/deliveryman/find-deliveryman-by-account-id";
import {
  DeliverymanAccountInUseError,
  DeliverymanAccountNotFoundError,
  InvalidDeliverymanAccountRoleError,
} from "../../../../domain/errors";
import { UpdateDeliverymanModel } from "../../../../domain/usecases/deliveryman/update-deliveryman";

const makeFakeDeliveryman = (): Deliveryman => ({
  id: 1,
  name: "any_name",
  lastName: "any_lastName",
  numberQualification: "any_numberQualification",
  phone: "any_phone",
});

interface SutTypes {
  sut: DbUpdateDeliveryman;
  updateDeliverymanRepositoryStub: UpdateDeliverymanRepository;
  loadAccountByIdRepositoryStub: LoadAccountByIdRepository;
  findDeliverymanByAccountIdRepositoryStub: FindDeliverymanByAccountIdRepository;
}

const makeUpdateDeliverymanRepository = (): UpdateDeliverymanRepository => {
  class UpdateDeliverymanRepositoryStub
    implements UpdateDeliverymanRepository {
    async update(
      id: number,
      data: Partial<Deliveryman>
    ): Promise<Deliveryman> {
      return await new Promise((resolve) => resolve(makeFakeDeliveryman()));
    }
  }
  return new UpdateDeliverymanRepositoryStub();
};

const makeLoadAccountByIdRepositoryStub = (): LoadAccountByIdRepository => ({
  loadById: jest.fn().mockResolvedValue({ id: 1, name: "any_name", email: "any_email@mail.com", role: "entregador", active: true, unitStoreId: null }),
});

const makeFindDeliverymanByAccountIdRepositoryStub = (): FindDeliverymanByAccountIdRepository => ({
  findByAccountId: jest.fn().mockResolvedValue(null),
});

const makeSut = (): SutTypes => {
  const updateDeliverymanRepositoryStub = makeUpdateDeliverymanRepository();
  const loadAccountByIdRepositoryStub = makeLoadAccountByIdRepositoryStub();
  const findDeliverymanByAccountIdRepositoryStub = makeFindDeliverymanByAccountIdRepositoryStub();
  const sut = new DbUpdateDeliveryman(
    updateDeliverymanRepositoryStub,
    loadAccountByIdRepositoryStub,
    findDeliverymanByAccountIdRepositoryStub,
  );
  return {
    sut,
    updateDeliverymanRepositoryStub,
    loadAccountByIdRepositoryStub,
    findDeliverymanByAccountIdRepositoryStub,
  };
};

describe("DbUpdateDeliveryman Usecase", () => {
  const id = 1;
  const data: UpdateDeliverymanModel = { name: "any_name" };

  test("Should call UpdateDeliverymanRepository with correct values", async () => {
    const { sut, updateDeliverymanRepositoryStub } = makeSut();
    const updateSpy = jest.spyOn(updateDeliverymanRepositoryStub, "update");
    await sut.update(id, data);
    expect(updateSpy).toHaveBeenCalledWith(1, { name: "any_name" });
  });

  test("Should throw if UpdateDeliverymanRepository throws", async () => {
    const { sut, updateDeliverymanRepositoryStub } = makeSut();
    jest
      .spyOn(updateDeliverymanRepositoryStub, "update")
      .mockReturnValueOnce(
        new Promise((resolve, reject) => reject(new Error()))
      );
    const promise = sut.update(id, data);
    await expect(promise).rejects.toThrow();
  });

  test("Should return a Deliveryman on success", async () => {
    const { sut } = makeSut();
    const deliveryman = await sut.update(id, data);
    expect(deliveryman).toEqual(makeFakeDeliveryman());
  });

  describe("accountId link", () => {
    const withAccount: UpdateDeliverymanModel = { name: "any_name", accountId: 7 };

    test("Should not look up account nor deliveryman link if accountId is absent", async () => {
      const { sut, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      await sut.update(id, data);
      expect(loadAccountByIdRepositoryStub.loadById).not.toHaveBeenCalled();
      expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).not.toHaveBeenCalled();
    });

    test("Should save null without looking up the account if accountId is null", async () => {
      const { sut, updateDeliverymanRepositoryStub, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateDeliverymanRepositoryStub, "update");
      await sut.update(id, { accountId: null });
      expect(loadAccountByIdRepositoryStub.loadById).not.toHaveBeenCalled();
      expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).not.toHaveBeenCalled();
      expect(updateSpy).toHaveBeenCalledWith(1, { accountId: null });
    });

    test("Should call the repositories with the accountId and save on success", async () => {
      const { sut, updateDeliverymanRepositoryStub, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateDeliverymanRepositoryStub, "update");
      const deliveryman = await sut.update(id, withAccount);
      expect(loadAccountByIdRepositoryStub.loadById).toHaveBeenCalledWith(7);
      expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).toHaveBeenCalledWith(7);
      expect(updateSpy).toHaveBeenCalledWith(1, withAccount);
      expect(deliveryman).toEqual(makeFakeDeliveryman());
    });

    test("Should succeed if the account is already linked to the same deliveryman", async () => {
      const { sut, updateDeliverymanRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockResolvedValueOnce({ id });
      const updateSpy = jest.spyOn(updateDeliverymanRepositoryStub, "update");
      await expect(sut.update(id, withAccount)).resolves.toEqual(makeFakeDeliveryman());
      expect(updateSpy).toHaveBeenCalledWith(1, withAccount);
    });

    test("Should throw DeliverymanAccountNotFoundError and not save if the account does not exist", async () => {
      const { sut, updateDeliverymanRepositoryStub, loadAccountByIdRepositoryStub } = makeSut();
      (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockResolvedValueOnce(null);
      const updateSpy = jest.spyOn(updateDeliverymanRepositoryStub, "update");
      await expect(sut.update(id, withAccount)).rejects.toBeInstanceOf(DeliverymanAccountNotFoundError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should throw InvalidDeliverymanAccountRoleError and not save if the account is not a deliveryman", async () => {
      const { sut, updateDeliverymanRepositoryStub, loadAccountByIdRepositoryStub } = makeSut();
      (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockResolvedValueOnce({ id: 7, role: "admin" });
      const updateSpy = jest.spyOn(updateDeliverymanRepositoryStub, "update");
      await expect(sut.update(id, withAccount)).rejects.toBeInstanceOf(InvalidDeliverymanAccountRoleError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should throw DeliverymanAccountInUseError and not save if the account is linked to another deliveryman", async () => {
      const { sut, updateDeliverymanRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockResolvedValueOnce({ id: 99 });
      const updateSpy = jest.spyOn(updateDeliverymanRepositoryStub, "update");
      await expect(sut.update(id, withAccount)).rejects.toBeInstanceOf(DeliverymanAccountInUseError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should throw if LoadAccountByIdRepository throws", async () => {
      const { sut, loadAccountByIdRepositoryStub } = makeSut();
      (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockRejectedValueOnce(new Error("load"));
      await expect(sut.update(id, withAccount)).rejects.toThrow("load");
    });

    test("Should throw if FindDeliverymanByAccountIdRepository throws", async () => {
      const { sut, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockRejectedValueOnce(new Error("find"));
      await expect(sut.update(id, withAccount)).rejects.toThrow("find");
    });
  });
});
