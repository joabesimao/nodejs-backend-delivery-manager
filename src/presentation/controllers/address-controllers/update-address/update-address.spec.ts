import { Validation } from "../../../protocols/validation";
import { InvalidParamError } from "../../../errors";
import { UpdateAddressController } from "./update-address";
import { badRequest, ok, serverError } from "../../../helpers/http/http-helper";
import { Address } from "../../../../domain/models/register/address-model";
import {
  UpdateAddress,
  UpdateAddressModel,
} from "../../../../domain/usecases/address/update-address";
import { HttpRequest } from "../../../protocols/http";

const makeFakeAddress = (): Address => ({
  street: "any_street",
  city: "any_city",
  neighborhood: "any_neighborhood",
  numberHouse: 123,
  reference: "any_reference",
});

interface SutTypes {
  sut: UpdateAddressController;
  updateAddressStub: UpdateAddress;
  validationStub: Validation;
}

const fakehttpRequest = (): HttpRequest => ({
  body: makeFakeAddress(),
  params: {
    id: 1,
  },
});

const makeUpdateAddress = (): UpdateAddress => {
  class UpdateAddressStub implements UpdateAddress {
    async update(
      id: number,
      infoToUpdate: UpdateAddressModel
    ): Promise<Address> {
      return await new Promise((resolve) => resolve(makeFakeAddress()));
    }
  }
  return new UpdateAddressStub();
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
  const updateAddressStub = makeUpdateAddress();
  const validationStub = makeValidation();
  const sut = new UpdateAddressController(updateAddressStub, validationStub);
  return {
    sut,
    updateAddressStub,
    validationStub,
  };
};

describe("Update Address Controller", () => {
  test("Should call Updateddress", async () => {
    const { sut, updateAddressStub } = makeSut();
    const updateSpy = jest.spyOn(updateAddressStub, "update");
    await sut.handle(fakehttpRequest());
    expect(updateSpy).toHaveBeenCalled();
  });

  test("Should call Updateddress with correct infos", async () => {
    const { sut, updateAddressStub } = makeSut();
    const updateSpy = jest.spyOn(updateAddressStub, "update");
    await sut.handle(fakehttpRequest());
    expect(updateSpy).toHaveBeenCalledWith(1, makeFakeAddress());
  });

  test("Should return 200 on success", async () => {
    const { sut } = makeSut();
    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(ok(makeFakeAddress()));
  });

  test("Should return 500 if UpdateAddress throws", async () => {
    const { sut, updateAddressStub } = makeSut();
    jest
      .spyOn(updateAddressStub, "update")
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

  test("Should return 400 and not call UpdateAddress if Validation fails", async () => {
    const { sut, validationStub, updateAddressStub } = makeSut();
    jest
      .spyOn(validationStub, "validate")
      .mockReturnValueOnce(new InvalidParamError("any_field"));
    const useCaseSpy = jest.spyOn(updateAddressStub, "update");
    const httpResponse = await sut.handle(fakehttpRequest());
    expect(httpResponse).toEqual(badRequest(new InvalidParamError("any_field")));
    expect(useCaseSpy).not.toHaveBeenCalled();
  });
});
