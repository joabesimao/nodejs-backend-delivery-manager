import { Validation } from "../../../protocols/validation";
import { InvalidParamError } from "../../../errors";
import { UpdateRegisterController } from "./update-register";
import { HttpRequest } from "../../../protocols/http";
import { RegisterModel } from "../../../../domain/models/register/register-model";
import { UpdateRegister } from "../../../../domain/usecases/register/update-register";
import { badRequest, conflict, ok, serverError } from "../../../helpers/http/http-helper";
import { CpfInUseError } from "../../../../domain/errors";

interface SutTypes {
  sut: UpdateRegisterController;
  updateRegisterStub: UpdateRegister;
  validationStub: Validation;
}

const fakehttpRequest = (): HttpRequest => ({
  body: {
    id: 1,
    client: {
      name: "any_name",
      cpf: "any_cpf",
      phone: "123456747",
    },
    address: {
      street: "any_rua",
      neighborhood: "any_bairro",
      numberHouse: 1,
      reference: "any_referencia",
      city: "any_city",
    },
  },
  params: {
    id: 1,
  },
});

const makeFakeRegisters = (): RegisterModel => ({
  id: 1,
  client: {
    name: "any_name",
    cpf: "any_cpf",
    phone: "123456747",
  },
  address: {
    street: "any_rua",
    neighborhood: "any_bairro",
    numberHouse: 1,
    reference: "any_referencia",
    city: "any_city",
  },
});

const makeUpdateRegister = (): UpdateRegister => {
  class UpdateRegisterStub implements UpdateRegister {
    async update(
      id: number,
      info: Partial<RegisterModel>,
    ): Promise<Promise<RegisterModel>> {
      return await new Promise((resolve) => resolve(makeFakeRegisters()));
    }
  }
  return new UpdateRegisterStub();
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
  const updateRegisterStub = makeUpdateRegister();
  const validationStub = makeValidation();
  const sut = new UpdateRegisterController(updateRegisterStub, validationStub);
  return {
    sut,
    updateRegisterStub,
    validationStub,
  };
};

describe("Update one Register Controller", () => {
  test("Should call update", async () => {
    const { sut, updateRegisterStub } = makeSut();
    const updateSpy = jest.spyOn(updateRegisterStub, "update");
    await sut.handle(fakehttpRequest());
    expect(updateSpy).toHaveBeenCalled();
  });

  test("Should call update with correct values", async () => {
    const { sut, updateRegisterStub } = makeSut();
    const updateSpy = jest.spyOn(updateRegisterStub, "update");

    await sut.handle(fakehttpRequest());
    expect(updateSpy).toHaveBeenCalledWith(1, makeFakeRegisters());
  });

  test("Should call UpdateRegisterController on success", async () => {
    const { sut } = makeSut();

    const updateData = await sut.handle(fakehttpRequest());
    expect(updateData).toEqual(ok(makeFakeRegisters()));
  });

  test("Should return 500 if UpdateRegisterController throws", async () => {
    const { sut, updateRegisterStub } = makeSut();
    jest
      .spyOn(updateRegisterStub, "update")
      .mockReturnValueOnce(
        new Promise((resolve, reject) => reject(new Error())),
      );

    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(serverError(new Error()));
  });

  test("Should return 409 if the cpf is already in use", async () => {
    const { sut, updateRegisterStub } = makeSut();
    jest
      .spyOn(updateRegisterStub, "update")
      .mockRejectedValueOnce(new CpfInUseError());

    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(conflict(new CpfInUseError()));
  });

  test("Should return 500 on unique violation of another field", async () => {
    const { sut, updateRegisterStub } = makeSut();
    const error = Object.assign(new Error(), {
      code: "P2002",
      meta: { target: ["addressId"] },
    });
    jest.spyOn(updateRegisterStub, "update").mockRejectedValueOnce(error);

    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(serverError(error));
  });
  test("Should call Validation with the request body", async () => {
    const { sut, validationStub } = makeSut();
    const validateSpy = jest.spyOn(validationStub, "validate");
    const httpRequest = fakehttpRequest();
    await sut.handle(httpRequest);
    expect(validateSpy).toHaveBeenCalledWith(httpRequest.body);
  });

  test("Should return 400 and not call UpdateRegister if Validation fails", async () => {
    const { sut, validationStub, updateRegisterStub } = makeSut();
    jest
      .spyOn(validationStub, "validate")
      .mockReturnValueOnce(new InvalidParamError("any_field"));
    const useCaseSpy = jest.spyOn(updateRegisterStub, "update");
    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(badRequest(new InvalidParamError("any_field")));
    expect(useCaseSpy).not.toHaveBeenCalled();
  });
});
