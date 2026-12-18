import { InvalidParamError } from "../../errors";
import { NotNullFieldValidation } from "./not-null-field-validation";

const makeSut = (): NotNullFieldValidation => new NotNullFieldValidation("name");

describe("NotNullFieldValidation", () => {
  test("Should return InvalidParamError if field is null", () => {
    expect(makeSut().validate({ name: null })).toEqual(new InvalidParamError("name"));
  });

  test.each([["absent", {}], ["a value", { name: "any_name" }], ["an empty string", { name: "" }]])(
    "Should not return if field is %s",
    (_, input) => {
      expect(makeSut().validate(input)).toBeFalsy();
    },
  );
});
