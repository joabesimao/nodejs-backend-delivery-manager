import { InvalidParamError } from "../../errors";
import { OptionalFieldTypeValidation } from "./optional-field-type-validation";

describe("OptionalFieldTypeValidation", () => {
  describe("string field", () => {
    const makeSut = (): OptionalFieldTypeValidation =>
      new OptionalFieldTypeValidation("name", "string");

    test("Should not return if field is absent", () => {
      const sut = makeSut();
      const error = sut.validate({});
      expect(error).toBeFalsy();
    });

    test("Should return InvalidParamError if field is not a string", () => {
      const sut = makeSut();
      const error = sut.validate({ name: 123 });
      expect(error).toEqual(new InvalidParamError("name"));
    });

    test("Should return InvalidParamError if field is an empty string", () => {
      const sut = makeSut();
      const error = sut.validate({ name: "   " });
      expect(error).toEqual(new InvalidParamError("name"));
    });

    test("Should not return if field is a valid string", () => {
      const sut = makeSut();
      const error = sut.validate({ name: "any_name" });
      expect(error).toBeFalsy();
    });
  });

  describe("number field", () => {
    const makeSut = (): OptionalFieldTypeValidation =>
      new OptionalFieldTypeValidation("price", "number");

    test("Should not return if field is absent", () => {
      const sut = makeSut();
      const error = sut.validate({});
      expect(error).toBeFalsy();
    });

    test("Should return InvalidParamError if field is not a number", () => {
      const sut = makeSut();
      const error = sut.validate({ price: "10" });
      expect(error).toEqual(new InvalidParamError("price"));
    });

    test("Should return InvalidParamError if field is not positive", () => {
      const sut = makeSut();
      const error = sut.validate({ price: -5 });
      expect(error).toEqual(new InvalidParamError("price"));
    });

    test("Should not return if field is a valid number", () => {
      const sut = makeSut();
      const error = sut.validate({ price: 10 });
      expect(error).toBeFalsy();
    });
  });

  describe("boolean field", () => {
    const makeSut = (): OptionalFieldTypeValidation =>
      new OptionalFieldTypeValidation("status", "boolean");

    test("Should not return if field is absent", () => {
      const sut = makeSut();
      const error = sut.validate({});
      expect(error).toBeFalsy();
    });

    test("Should return InvalidParamError if field is not a boolean", () => {
      const sut = makeSut();
      const error = sut.validate({ status: "true" });
      expect(error).toEqual(new InvalidParamError("status"));
    });

    test("Should not return if field is a valid boolean", () => {
      const sut = makeSut();
      const error = sut.validate({ status: false });
      expect(error).toBeFalsy();
    });
  });

  describe("positiveInteger field", () => {
    const makeSut = (): OptionalFieldTypeValidation =>
      new OptionalFieldTypeValidation("accountId", "positiveInteger");

    test("Should not return if field is absent", () => {
      expect(makeSut().validate({})).toBeFalsy();
    });

    test("Should not return if field is null", () => {
      expect(makeSut().validate({ accountId: null })).toBeFalsy();
    });

    test("Should not return if field is a positive integer", () => {
      expect(makeSut().validate({ accountId: 5 })).toBeFalsy();
      expect(makeSut().validate({ accountId: 2147483647 })).toBeFalsy();
    });

    test.each([["a string", "5"], ["zero", 0], ["a negative", -1], ["a decimal", 1.5], ["NaN", NaN], ["a boolean", true], ["above INT4 range", 2147483648]])(
      "Should return InvalidParamError if field is %s",
      (_, value) => {
        expect(makeSut().validate({ accountId: value })).toEqual(new InvalidParamError("accountId"));
      },
    );
  });

  describe("text field", () => {
    const makeSut = (): OptionalFieldTypeValidation =>
      new OptionalFieldTypeValidation("reference", "text");

    test("Should not return if field is absent", () => {
      expect(makeSut().validate({})).toBeFalsy();
    });

    test("Should not return if field is a string, even an empty one", () => {
      expect(makeSut().validate({ reference: "any_reference" })).toBeFalsy();
      expect(makeSut().validate({ reference: "" })).toBeFalsy();
    });

    test.each([["a number", 1], ["a boolean", true], ["an object", {}]])(
      "Should return InvalidParamError if field is %s",
      (_, value) => {
        expect(makeSut().validate({ reference: value })).toEqual(new InvalidParamError("reference"));
      },
    );
  });

  describe("houseNumber field", () => {
    const makeSut = (): OptionalFieldTypeValidation =>
      new OptionalFieldTypeValidation("numberHouse", "houseNumber");

    test("Should not return if field is absent", () => {
      expect(makeSut().validate({})).toBeFalsy();
    });

    test.each([["zero", 0], ["an integer", 120], ["a digits string", "120"], ["INT4 max", 2147483647]])(
      "Should not return if field is %s",
      (_, value) => {
        expect(makeSut().validate({ numberHouse: value })).toBeFalsy();
      },
    );

    test.each([
      ["a negative", -1],
      ["a decimal", 1.5],
      ["NaN", NaN],
      ["above INT4 range", 2147483648],
      ["an empty string", ""],
      ["a non-digit string", "12a"],
      ["a too long digits string", "1234567890"],
      ["a boolean", true],
    ])("Should return InvalidParamError if field is %s", (_, value) => {
      expect(makeSut().validate({ numberHouse: value })).toEqual(new InvalidParamError("numberHouse"));
    });
  });
});
