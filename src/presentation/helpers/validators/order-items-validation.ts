import { InvalidParamError } from "../../errors";
import { Validation } from "../../protocols/validation";
import { MAX_INT4 } from "./optional-field-type-validation";

export const MAX_ORDER_ITEMS = 100;

const isPositiveInt4 = (value: unknown): boolean =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value > 0 &&
  value <= MAX_INT4;

export class OrderItemsValidation implements Validation {
  constructor(private readonly fieldName: string) {}
  validate(input: any): Error {
    const items = input[this.fieldName];
    if (items === undefined) {
      return null;
    }
    const valid =
      Array.isArray(items) &&
      items.length > 0 &&
      items.length <= MAX_ORDER_ITEMS &&
      items.every(
        (item) =>
          item !== null &&
          typeof item === "object" &&
          isPositiveInt4(item.productId) &&
          isPositiveInt4(item.quantity),
      );
    if (!valid) {
      return new InvalidParamError(this.fieldName);
    }
  }
}
