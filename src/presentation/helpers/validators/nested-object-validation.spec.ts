import { InvalidParamError } from "../../errors";
import { Validation } from "../../protocols/validation";
import { NestedObjectValidation } from "./nested-object-validation";

const makeValidation = (): Validation => {
  class ValidationStub implements Validation {
    validate(input: any): Error {
      return null as any;
    }
  }
  return new ValidationStub();
};

const makeSut = () => {
  const validationStub = makeValidation();
  const sut = new NestedObjectValidation("client", validationStub);
  return { sut, validationStub };
};

describe("NestedObjectValidation", () => {
  test("Should not return and not call the inner validation if field is absent", async () => {
    const { sut, validationStub } = makeSut();
    const validateSpy = jest.spyOn(validationStub, "validate");
    expect(await sut.validate({})).toBeFalsy();
    expect(validateSpy).not.toHaveBeenCalled();
  });

  test.each([["null", null], ["a string", "any"], ["a number", 1], ["an array", []]])(
    "Should return InvalidParamError if field is %s",
    async (_, value) => {
      const { sut } = makeSut();
      expect(await sut.validate({ client: value })).toEqual(new InvalidParamError("client"));
    },
  );

  test("Should call the inner validation with the nested object", async () => {
    const { sut, validationStub } = makeSut();
    const validateSpy = jest.spyOn(validationStub, "validate");
    await sut.validate({ client: { name: "any_name" } });
    expect(validateSpy).toHaveBeenCalledWith({ name: "any_name" });
  });

  test("Should return the error of the inner validation", async () => {
    const { sut, validationStub } = makeSut();
    jest.spyOn(validationStub, "validate").mockReturnValueOnce(new InvalidParamError("name"));
    expect(await sut.validate({ client: { name: 1 } })).toEqual(new InvalidParamError("name"));
  });
});
