import { DbAddDeliveryman } from "./db-add-deliveryman";
import { AddDeliverymanRepository } from "../../../protocols/db/deliveryman/add-deliveryman";
import { Deliveryman } from "../../../../domain/models/deliveryman/deliveryman-model";
import { LoadAccountByIdRepository } from "../../../protocols/db/account/load-account-by-id-repository";
import { FindDeliverymanByAccountIdRepository } from "../../../protocols/db/deliveryman/find-deliveryman-by-account-id";
import {
  DeliverymanAccountInUseError,
  DeliverymanAccountNotFoundError,
  InvalidDeliverymanAccountRoleError,
} from "../../../../domain/errors";
import { AddDeliverymanModel } from "../../../../domain/usecases/deliveryman/add-deliveryman";

interface SutTypes {
  sut: DbAddDeliveryman;
  addDeliverymanRepositoryStub: AddDeliverymanRepository;
  loadAccountByIdRepositoryStub: LoadAccountByIdRepository;
  findDeliverymanByAccountIdRepositoryStub: FindDeliverymanByAccountIdRepository;
}

const makeDeliveryman = (): Deliveryman => ({
  id: 1,
  name: "any_name",
  lastName: "any_lastName",
  numberQualification: "any_numberQualification",
  phone: "any_phone",
  cpf: "any_cpf",
});

const makeAddDeliverymanModel = (): AddDeliverymanModel => ({
  name: "any_name",
  lastName: "any_lastName",
  numberQualification: "any_numberQualification",
  phone: "any_phone",
  cpf: "any_cpf",
});

const makeAddDeliverymanRepository = (): AddDeliverymanRepository => {
  class AddDeliverymanRepositoryStub implements AddDeliverymanRepository {
    async add(deliveryman: AddDeliverymanModel): Promise<Deliveryman> {
      return await new Promise((resolve) => resolve(makeDeliveryman()));
    }
  }
  return new AddDeliverymanRepositoryStub();
};

const makeLoadAccountByIdRepositoryStub = (): LoadAccountByIdRepository => ({
  loadById: jest.fn().mockResolvedValue({ id: 1, name: "any_name", email: "any_email@mail.com", role: "entregador", active: true, unitStoreId: null }),
});

const makeFindDeliverymanByAccountIdRepositoryStub = (): FindDeliverymanByAccountIdRepository => ({
  findByAccountId: jest.fn().mockResolvedValue(null),
});

const makeSut = (): SutTypes => {
  const addDeliverymanRepositoryStub = makeAddDeliverymanRepository();
  const loadAccountByIdRepositoryStub = makeLoadAccountByIdRepositoryStub();
  const findDeliverymanByAccountIdRepositoryStub = makeFindDeliverymanByAccountIdRepositoryStub();
  const sut = new DbAddDeliveryman(
    addDeliverymanRepositoryStub,
    loadAccountByIdRepositoryStub,
    findDeliverymanByAccountIdRepositoryStub,
  );
  return {
    sut,
    addDeliverymanRepositoryStub,
    loadAccountByIdRepositoryStub,
    findDeliverymanByAccountIdRepositoryStub,
  };
};

describe("DbAddDeliveryman Usecase", () => {
  test("Should call AddDeliverymanRepository with correct values", async () => {
    const { sut, addDeliverymanRepositoryStub } = makeSut();
    const addSpy = jest.spyOn(addDeliverymanRepositoryStub, "add");
    await sut.add(makeAddDeliverymanModel());
    expect(addSpy).toHaveBeenCalledWith({
      name: "any_name",
      lastName: "any_lastName",
      numberQualification: "any_numberQualification",
      phone: "any_phone",
      cpf: "any_cpf",
    });
  });

  test("Should throw if AddDeliverymanRepository throws", async () => {
    const { sut, addDeliverymanRepositoryStub } = makeSut();
    jest
      .spyOn(addDeliverymanRepositoryStub, "add")
      .mockReturnValueOnce(
        new Promise((resolve, reject) => reject(new Error()))
      );
    const promise = sut.add(makeAddDeliverymanModel());
    await expect(promise).rejects.toThrow();
  });

  test("Should return a Deliveryman on success", async () => {
    const { sut } = makeSut();
    const deliveryman = await sut.add(makeAddDeliverymanModel());
    expect(deliveryman).toEqual(makeDeliveryman());
  });

  describe("accountId link", () => {
    const withAccount = (): AddDeliverymanModel => ({ ...makeAddDeliverymanModel(), accountId: 7 });

    test("Should not look up account nor deliveryman link if accountId is absent", async () => {
      const { sut, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      await sut.add(makeAddDeliverymanModel());
      expect(loadAccountByIdRepositoryStub.loadById).not.toHaveBeenCalled();
      expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).not.toHaveBeenCalled();
    });

    test("Should not look up account if accountId is null", async () => {
      const { sut, loadAccountByIdRepositoryStub } = makeSut();
      await sut.add({ ...makeAddDeliverymanModel(), accountId: null });
      expect(loadAccountByIdRepositoryStub.loadById).not.toHaveBeenCalled();
    });

    test("Should call the repositories with the accountId and save on success", async () => {
      const { sut, addDeliverymanRepositoryStub, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      const addSpy = jest.spyOn(addDeliverymanRepositoryStub, "add");
      const deliveryman = await sut.add(withAccount());
      expect(loadAccountByIdRepositoryStub.loadById).toHaveBeenCalledWith(7);
      expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).toHaveBeenCalledWith(7);
      expect(addSpy).toHaveBeenCalledWith(withAccount());
      expect(deliveryman).toEqual(makeDeliveryman());
    });

    test("Should throw DeliverymanAccountNotFoundError and not save if the account does not exist", async () => {
      const { sut, addDeliverymanRepositoryStub, loadAccountByIdRepositoryStub } = makeSut();
      (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockResolvedValueOnce(null);
      const addSpy = jest.spyOn(addDeliverymanRepositoryStub, "add");
      await expect(sut.add(withAccount())).rejects.toBeInstanceOf(DeliverymanAccountNotFoundError);
      expect(addSpy).not.toHaveBeenCalled();
    });

    test("Should throw InvalidDeliverymanAccountRoleError and not save if the account is not a deliveryman", async () => {
      const { sut, addDeliverymanRepositoryStub, loadAccountByIdRepositoryStub } = makeSut();
      (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockResolvedValueOnce({ id: 7, role: "admin" });
      const addSpy = jest.spyOn(addDeliverymanRepositoryStub, "add");
      await expect(sut.add(withAccount())).rejects.toBeInstanceOf(InvalidDeliverymanAccountRoleError);
      expect(addSpy).not.toHaveBeenCalled();
    });

    test("Should throw DeliverymanAccountInUseError and not save if the account is linked to another deliveryman", async () => {
      const { sut, addDeliverymanRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockResolvedValueOnce({ id: 99 });
      const addSpy = jest.spyOn(addDeliverymanRepositoryStub, "add");
      await expect(sut.add(withAccount())).rejects.toBeInstanceOf(DeliverymanAccountInUseError);
      expect(addSpy).not.toHaveBeenCalled();
    });

    test("Should throw if LoadAccountByIdRepository throws", async () => {
      const { sut, loadAccountByIdRepositoryStub } = makeSut();
      (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockRejectedValueOnce(new Error("load"));
      await expect(sut.add(withAccount())).rejects.toThrow("load");
    });

    test("Should throw if FindDeliverymanByAccountIdRepository throws", async () => {
      const { sut, findDeliverymanByAccountIdRepositoryStub } = makeSut();
      (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockRejectedValueOnce(new Error("find"));
      await expect(sut.add(withAccount())).rejects.toThrow("find");
    });
  });
});
