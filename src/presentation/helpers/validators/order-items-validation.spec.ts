import { InvalidParamError } from "../../errors";
import { MAX_INT4 } from "./optional-field-type-validation";
import { MAX_ORDER_ITEMS, OrderItemsValidation } from "./order-items-validation";

const makeSut = (): OrderItemsValidation => new OrderItemsValidation("items");

describe("OrderItemsValidation", () => {
  test("Should not return if items is absent", () => {
    expect(makeSut().validate({})).toBeFalsy();
  });

  test("Should not return for a valid list of items", () => {
    const error = makeSut().validate({
      items: [
        { productId: 1, quantity: 2 },
        { productId: 3, quantity: 1 },
      ],
    });
    expect(error).toBeFalsy();
  });

  test("Should accept the boundary value MAX_INT4", () => {
    const error = makeSut().validate({
      items: [{ productId: MAX_INT4, quantity: MAX_INT4 }],
    });
    expect(error).toBeFalsy();
  });

  test("Should accept exactly MAX_ORDER_ITEMS items", () => {
    const items = Array.from({ length: MAX_ORDER_ITEMS }, (_, i) => ({ productId: i + 1, quantity: 1 }));
    expect(makeSut().validate({ items })).toBeFalsy();
  });

  test("Should return InvalidParamError when items exceed MAX_ORDER_ITEMS", () => {
    const items = Array.from({ length: MAX_ORDER_ITEMS + 1 }, (_, i) => ({ productId: i + 1, quantity: 1 }));
    expect(makeSut().validate({ items })).toEqual(new InvalidParamError("items"));
  });

  test("Should accept duplicated productIds", () => {
    const error = makeSut().validate({
      items: [
        { productId: 1, quantity: 1 },
        { productId: 1, quantity: 1 },
      ],
    });
    expect(error).toBeFalsy();
  });

  test.each([
    ["an empty array", []],
    ["null", null],
    ["a string", "abc"],
    ["a number", 5],
    ["an object", { productId: 1, quantity: 1 }],
  ])("Should return InvalidParamError if items is %s", (_, items) => {
    expect(makeSut().validate({ items })).toEqual(new InvalidParamError("items"));
  });

  test.each([
    ["null", null],
    ["a number", 1],
    ["a string", "x"],
    ["undefined", undefined],
  ])("Should return InvalidParamError if an item is %s", (_, item) => {
    const error = makeSut().validate({
      items: [{ productId: 1, quantity: 1 }, item],
    });
    expect(error).toEqual(new InvalidParamError("items"));
  });

  test.each([
    ["zero", 0],
    ["negative", -1],
    ["decimal", 1.5],
    ["numeric string", "2"],
    ["null", null],
    ["undefined", undefined],
    ["NaN", NaN],
    ["Infinity", Infinity],
    ["above MAX_INT4", MAX_INT4 + 1],
  ])("Should return InvalidParamError if quantity is %s", (_, quantity) => {
    const error = makeSut().validate({ items: [{ productId: 1, quantity }] });
    expect(error).toEqual(new InvalidParamError("items"));
  });

  test.each([
    ["zero", 0],
    ["negative", -3],
    ["decimal", 2.2],
    ["numeric string", "1"],
    ["null", null],
    ["undefined", undefined],
    ["above MAX_INT4", MAX_INT4 + 1],
  ])("Should return InvalidParamError if productId is %s", (_, productId) => {
    const error = makeSut().validate({ items: [{ productId, quantity: 1 }] });
    expect(error).toEqual(new InvalidParamError("items"));
  });

  test("Should use the configured field name", () => {
    const error = new OrderItemsValidation("lines").validate({ lines: [] });
    expect(error).toEqual(new InvalidParamError("lines"));
  });
});
