import { CityNameInUseError } from "../../../../domain/errors";
import { Validation } from "../../../protocols/validation";
import { InvalidParamError } from "../../../errors";
import { UpdateCityController } from "./update-city";
import { HttpRequest } from "../../../protocols/http";
import { badRequest, conflict, ok, serverError } from "../../../helpers/http/http-helper";
import { City } from "../../../../domain/models/city/city-model";
import {
  UpdateCity,
  UpdateCityModel,
} from "../../../../domain/usecases/city/update-city";

const makeFakeRequest = (): HttpRequest => ({
  params: {
    id: "1",
  },
  body: {
    name: "any_name",
  },
});

const makeFakeCity = (): City => ({
  id: 1,
  name: "any_name",
});

interface SutTypes {
  sut: UpdateCityController;
  updateCityStub: UpdateCity;
  validationStub: Validation;
}

const makeUpdateCityStub = (): UpdateCity => {
  class UpdateCityStub implements UpdateCity {
    async update(id: number, data: UpdateCityModel): Promise<City> {
      return await new Promise((resolve) => resolve(makeFakeCity()));
    }
  }
  return new UpdateCityStub();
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
  const updateCityStub = makeUpdateCityStub();
  const validationStub = makeValidation();
  const sut = new UpdateCityController(updateCityStub, validationStub);
  return {
    sut,
    updateCityStub,
    validationStub,
  };
};

describe("UpdateCity Controller", () => {
  test("Should call UpdateCity with correct values", async () => {
    const { sut, updateCityStub } = makeSut();
    const updateSpy = jest.spyOn(updateCityStub, "update");
    await sut.handle(makeFakeRequest());
    expect(updateSpy).toHaveBeenCalledWith(1, {
      name: "any_name",
    });
  });

  test("Should return 500 if UpdateCity throws", async () => {
    const { sut, updateCityStub } = makeSut();
    jest
      .spyOn(updateCityStub, "update")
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

  test("Should return 400 and not call UpdateCity if Validation fails", async () => {
    const { sut, validationStub, updateCityStub } = makeSut();
    jest
      .spyOn(validationStub, "validate")
      .mockReturnValueOnce(new InvalidParamError("any_field"));
    const useCaseSpy = jest.spyOn(updateCityStub, "update");
    const httpResponse = await sut.handle(makeFakeRequest());
    expect(httpResponse).toEqual(badRequest(new InvalidParamError("any_field")));
    expect(useCaseSpy).not.toHaveBeenCalled();
  });

  test("Should call UpdateCity with the trimmed name", async () => {
    const { sut, updateCityStub } = makeSut();
    const updateSpy = jest.spyOn(updateCityStub, "update");
    await sut.handle({ params: { id: "1" }, body: { name: "  any_name  " } });
    expect(updateSpy).toHaveBeenCalledWith(1, { name: "any_name" });
  });

  test("Should call UpdateCity without name if it is absent", async () => {
    const { sut, updateCityStub } = makeSut();
    const updateSpy = jest.spyOn(updateCityStub, "update");
    await sut.handle({ params: { id: "1" }, body: {} });
    expect(updateSpy).toHaveBeenCalledWith(1, {});
  });

  test("Should return 409 if the city name is already in use", async () => {
    const { sut, updateCityStub } = makeSut();
    jest.spyOn(updateCityStub, "update").mockRejectedValueOnce(new CityNameInUseError());
    const httpResponse = await sut.handle(makeFakeRequest());
    expect(httpResponse).toEqual(conflict(new CityNameInUseError()));
  });
});
