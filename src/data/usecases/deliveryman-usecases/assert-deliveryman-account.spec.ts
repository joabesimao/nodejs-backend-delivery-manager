import { assertDeliverymanAccount } from "./assert-deliveryman-account";
import {
  DeliverymanAccountInUseError,
  DeliverymanAccountNotFoundError,
  InvalidDeliverymanAccountRoleError,
} from "../../../domain/errors";
import { LoadAccountByIdRepository } from "../../protocols/db/account/load-account-by-id-repository";
import { FindDeliverymanByAccountIdRepository } from "../../protocols/db/deliveryman/find-deliveryman-by-account-id";

interface SutTypes {
  loadAccountByIdRepositoryStub: LoadAccountByIdRepository;
  findDeliverymanByAccountIdRepositoryStub: FindDeliverymanByAccountIdRepository;
  run: (accountId: number | null | undefined, currentDeliverymanId?: number) => Promise<void>;
}

const makeSut = (): SutTypes => {
  const loadAccountByIdRepositoryStub: LoadAccountByIdRepository = {
    loadById: jest.fn().mockResolvedValue({ id: 7, role: "entregador" }),
  };
  const findDeliverymanByAccountIdRepositoryStub: FindDeliverymanByAccountIdRepository = {
    findByAccountId: jest.fn().mockResolvedValue(null),
  };
  const run = (accountId: number | null | undefined, currentDeliverymanId?: number) =>
    assertDeliverymanAccount(
      loadAccountByIdRepositoryStub,
      findDeliverymanByAccountIdRepositoryStub,
      accountId,
      currentDeliverymanId,
    );
  return { loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub, run };
};

describe("assertDeliverymanAccount", () => {
  test.each<[number | null | undefined]>([[undefined], [null]])("Should do nothing and not query if accountId is %s", async (accountId) => {
    const { run, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
    await expect(run(accountId)).resolves.toBeUndefined();
    expect(loadAccountByIdRepositoryStub.loadById).not.toHaveBeenCalled();
    expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).not.toHaveBeenCalled();
  });

  test("Should resolve when the account is a free deliveryman account", async () => {
    const { run, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
    await expect(run(7)).resolves.toBeUndefined();
    expect(loadAccountByIdRepositoryStub.loadById).toHaveBeenCalledWith(7);
    expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).toHaveBeenCalledWith(7);
  });

  test("Should throw DeliverymanAccountNotFoundError if the account does not exist", async () => {
    const { run, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
    (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockResolvedValueOnce(null);
    await expect(run(7)).rejects.toBeInstanceOf(DeliverymanAccountNotFoundError);
    expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).not.toHaveBeenCalled();
  });

  test("Should throw InvalidDeliverymanAccountRoleError if the role is not entregador", async () => {
    const { run, loadAccountByIdRepositoryStub, findDeliverymanByAccountIdRepositoryStub } = makeSut();
    (loadAccountByIdRepositoryStub.loadById as jest.Mock).mockResolvedValueOnce({ id: 7, role: "admin" });
    await expect(run(7)).rejects.toBeInstanceOf(InvalidDeliverymanAccountRoleError);
    expect(findDeliverymanByAccountIdRepositoryStub.findByAccountId).not.toHaveBeenCalled();
  });

  test("Should throw DeliverymanAccountInUseError if linked to another deliveryman", async () => {
    const { run, findDeliverymanByAccountIdRepositoryStub } = makeSut();
    (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockResolvedValueOnce({ id: 2 });
    await expect(run(7, 1)).rejects.toBeInstanceOf(DeliverymanAccountInUseError);
  });

  test("Should throw DeliverymanAccountInUseError if linked and there is no current deliveryman", async () => {
    const { run, findDeliverymanByAccountIdRepositoryStub } = makeSut();
    (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockResolvedValueOnce({ id: 2 });
    await expect(run(7)).rejects.toBeInstanceOf(DeliverymanAccountInUseError);
  });

  test("Should resolve if linked to the current deliveryman itself", async () => {
    const { run, findDeliverymanByAccountIdRepositoryStub } = makeSut();
    (findDeliverymanByAccountIdRepositoryStub.findByAccountId as jest.Mock).mockResolvedValueOnce({ id: 1 });
    await expect(run(7, 1)).resolves.toBeUndefined();
  });
});
