import { InvalidParamError } from "../../errors";
import { NonNegativeIntegerValidation } from "./non-negative-integer-validation";

const makeSut = (): NonNegativeIntegerValidation => new NonNegativeIntegerValidation("stock");

describe("NonNegativeIntegerValidation", () => {
  test("Should return null if field is absent", () => {
    const sut = makeSut();
    expect(sut.validate({})).toBeFalsy();
  });

  test("Should return null for zero and positive integers", () => {
    const sut = makeSut();
    expect(sut.validate({ stock: 0 })).toBeFalsy();
    expect(sut.validate({ stock: 15 })).toBeFalsy();
    expect(sut.validate({ stock: 2147483647 })).toBeFalsy();
  });

  test.each([null, -1, 1.5, "5", NaN, Infinity, true, 2147483648, 1e20])(
    "Should return InvalidParamError for %p",
    (value) => {
      const sut = makeSut();
      expect(sut.validate({ stock: value })).toEqual(new InvalidParamError("stock"));
    },
  );
});
