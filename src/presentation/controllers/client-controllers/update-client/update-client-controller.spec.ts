import { Validation } from "../../../protocols/validation";
import { InvalidParamError } from "../../../errors";
import { UpdateClientController } from "./update-client-controller";
import { UpdateClient } from "../../../../domain/usecases/client/update-client";
import { badRequest, ok, serverError } from "../../../helpers/http/http-helper";
import {
  Client,
  ClientModel,
} from "../../../../domain/models/client/client-model";
import { HttpRequest } from "../../../protocols/http";

const makeFakeUpdateClient = (): ClientModel => ({
  name: "any_name",
  cpf: "any_cpf",
  phone: "any_number",
});

const fakehttpRequest = (): HttpRequest => ({
  body: {
    name: "any_name",
    cpf: "any_cpf",
    phone: "any_number",
  },
  params: {
    id: 1,
  },
});

interface SutTypes {
  sut: UpdateClientController;
  updateClientStub: UpdateClient;
  validationStub: Validation;
}

const makeUpdateClient = (): UpdateClient => {
  class UpdateClientStub implements UpdateClient {
    async update(id: number, infoToUpdate: ClientModel): Promise<Client> {
      return await new Promise((resolve) => resolve(makeFakeUpdateClient()));
    }
  }
  return new UpdateClientStub();
};

const makeValidation = (): Validation => {
  class ValidationStub implements Validation {
    validate(input: any): Error {
      return null as any;
    }
  }
  return new ValidationStub();
};

const makeSut = (): SutTypes => {
  const updateClientStub = makeUpdateClient();
  const validationStub = makeValidation();
  const sut = new UpdateClientController(updateClientStub, validationStub);
  return {
    sut,
    updateClientStub,
    validationStub,
  };
};

describe("Load update client Controller", () => {
  test("Should call UpdateClient", async () => {
    const { sut, updateClientStub } = makeSut();
    const loadSpy = jest.spyOn(updateClientStub, "update");
    await sut.handle(fakehttpRequest());
    expect(loadSpy).toHaveBeenCalled();
  });

  test("Should call updateClient with correct values", async () => {
    const { sut, updateClientStub } = makeSut();
    const loadSpy = jest.spyOn(updateClientStub, "update");
    await sut.handle(fakehttpRequest());
    expect(loadSpy).toHaveBeenCalledWith(1, {
      name: "any_name",
      cpf: "any_cpf",
      phone: "any_number",
    });
  });

  test("Should return update client on success", async () => {
    const { sut } = makeSut();
    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(ok(makeFakeUpdateClient()));
  });

  test("Should return 500 if UpdateClient throws", async () => {
    const { sut, updateClientStub } = makeSut();
    jest
      .spyOn(updateClientStub, "update")
      .mockReturnValueOnce(
        new Promise((resolve, reject) => reject(new Error()))
      );

    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(serverError(new Error()));
  });
  test("Should call Validation with the request body", async () => {
    const { sut, validationStub } = makeSut();
    const validateSpy = jest.spyOn(validationStub, "validate");
    const httpRequest = fakehttpRequest();
    await sut.handle(httpRequest);
    expect(validateSpy).toHaveBeenCalledWith(httpRequest.body);
  });

  test("Should return 400 and not call UpdateClient if Validation fails", async () => {
    const { sut, validationStub, updateClientStub } = makeSut();
    jest
      .spyOn(validationStub, "validate")
      .mockReturnValueOnce(new InvalidParamError("any_field"));
    const useCaseSpy = jest.spyOn(updateClientStub, "update");
    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(badRequest(new InvalidParamError("any_field")));
    expect(useCaseSpy).not.toHaveBeenCalled();
  });
});
