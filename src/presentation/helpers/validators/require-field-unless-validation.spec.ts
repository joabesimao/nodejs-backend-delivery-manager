import { MissingParamError } from "../../errors";
import { RequireFieldUnlessValidation } from "./require-field-unless-validation";

const makeSut = (): RequireFieldUnlessValidation =>
  new RequireFieldUnlessValidation("amount", "items");

describe("RequireFieldUnlessValidation", () => {
  test("Should return MissingParamError if both fields are absent", () => {
    expect(makeSut().validate({})).toEqual(new MissingParamError("amount"));
  });

  test.each([
    ["null", null],
    ["an empty string", ""],
    ["a blank string", "   "],
  ])("Should return MissingParamError if field is %s and alternative is absent", (_, amount) => {
    expect(makeSut().validate({ amount })).toEqual(new MissingParamError("amount"));
  });

  test("Should not return if the field is present", () => {
    expect(makeSut().validate({ amount: 10 })).toBeFalsy();
  });

  test("Should not return if the alternative field is present", () => {
    expect(makeSut().validate({ items: [{ productId: 1, quantity: 1 }] })).toBeFalsy();
  });

  test("Should not return if the alternative is present even when invalid, leaving it to other validators", () => {
    expect(makeSut().validate({ items: [] })).toBeFalsy();
    expect(makeSut().validate({ items: null })).toBeFalsy();
  });

  test("Should treat a null alternative as present", () => {
    expect(makeSut().validate({ items: null })).toBeFalsy();
  });

  test("Should not return if both are present", () => {
    expect(makeSut().validate({ amount: 1, items: [] })).toBeFalsy();
  });
});
