import { CityNameInUseError } from "../../../../domain/errors";
import { Validation } from "../../../protocols/validation";
import { InvalidParamError } from "../../../errors";
import { AddCityController } from "./add-city";
import { HttpRequest } from "../../../protocols/http";
import { badRequest, conflict, ok, serverError } from "../../../helpers/http/http-helper";
import { City } from "../../../../domain/models/city/city-model";
import {
  AddCity,
  AddCityModel,
} from "../../../../domain/usecases/city/add-city";

const makeFakeRequest = (): HttpRequest => ({
  body: {
    name: "any_name",
  },
});

const makeFakeCity = (): City => ({
  id: 1,
  name: "any_name",
});

interface SutTypes {
  sut: AddCityController;
  addCityStub: AddCity;
  validationStub: Validation;
}

const makeAddCityStub = (): AddCity => {
  class AddCityStub implements AddCity {
    async add(city: AddCityModel): Promise<City> {
      return await new Promise((resolve) => resolve(makeFakeCity()));
    }
  }
  return new AddCityStub();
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
  const addCityStub = makeAddCityStub();
  const validationStub = makeValidation();
  const sut = new AddCityController(addCityStub, validationStub);
  return {
    sut,
    addCityStub,
    validationStub,
  };
};

describe("AddCity Controller", () => {
  test("Should call AddCity with correct values", async () => {
    const { sut, addCityStub } = makeSut();
    const addSpy = jest.spyOn(addCityStub, "add");
    await sut.handle(makeFakeRequest());
    expect(addSpy).toHaveBeenCalledWith({
      name: "any_name",
    });
  });

  test("Should return 500 if AddCity throws", async () => {
    const { sut, addCityStub } = makeSut();
    jest
      .spyOn(addCityStub, "add")
      .mockReturnValueOnce(
        new Promise((resolve, reject) => reject(new Error()))
      );
    const httpResponse = await sut.handle(makeFakeRequest());
    expect(httpResponse).toEqual(serverError(new Error()));
  });

  test("Should return 200 on success", async () => {
    const { sut } = makeSut();
    const httpResponse = await sut.handle(makeFakeRequest());
    expect(httpResponse).toEqual(ok(makeFakeCity()));
  });
  test("Should call Validation with the request body", async () => {
    const { sut, validationStub } = makeSut();
    const validateSpy = jest.spyOn(validationStub, "validate");
    const httpRequest = makeFakeRequest();
    await sut.handle(httpRequest);
    expect(validateSpy).toHaveBeenCalledWith(httpRequest.body);
  });

  test("Should return 400 and not call AddCity if Validation fails", async () => {
    const { sut, validationStub, addCityStub } = makeSut();
    jest
      .spyOn(validationStub, "validate")
      .mockReturnValueOnce(new InvalidParamError("any_field"));
    const useCaseSpy = jest.spyOn(addCityStub, "add");
    const httpResponse = await sut.handle(makeFakeRequest());
    expect(httpResponse).toEqual(badRequest(new InvalidParamError("any_field")));
    expect(useCaseSpy).not.toHaveBeenCalled();
  });

  test("Should call AddCity with the trimmed name", async () => {
    const { sut, addCityStub } = makeSut();
    const addSpy = jest.spyOn(addCityStub, "add");
    await sut.handle({ body: { name: "  any_name  " } });
    expect(addSpy).toHaveBeenCalledWith({ name: "any_name" });
  });

  test("Should return 409 if the city name is already in use", async () => {
    const { sut, addCityStub } = makeSut();
    jest.spyOn(addCityStub, "add").mockRejectedValueOnce(new CityNameInUseError());
    const httpResponse = await sut.handle(makeFakeRequest());
    expect(httpResponse).toEqual(conflict(new CityNameInUseError()));
  });
});
