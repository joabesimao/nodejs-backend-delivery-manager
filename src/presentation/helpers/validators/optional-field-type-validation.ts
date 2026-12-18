import { InvalidParamError } from "../../errors";
import { Validation } from "../../protocols/validation";

type FieldType = "string" | "text" | "number" | "boolean" | "positiveInteger" | "houseNumber";

export const MAX_INT4 = 2147483647;
const DIGITS_ONLY = /^\d{1,9}$/;

const isHouseNumber = (value: unknown): boolean =>
  typeof value === "string"
    ? DIGITS_ONLY.test(value)
    : typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_INT4;

export class OptionalFieldTypeValidation implements Validation {
  constructor(
    private readonly fieldName: string,
    private readonly fieldType: FieldType
  ) {}

  validate(input: any): Error {
    const value = input[this.fieldName];
    if (value === undefined || value === null) return;

    if (this.fieldType === "string" && (typeof value !== "string" || value.trim() === "")) {
      return new InvalidParamError(this.fieldName);
    }
    if (this.fieldType === "text" && typeof value !== "string") {
      return new InvalidParamError(this.fieldName);
    }
    if (this.fieldType === "houseNumber" && !isHouseNumber(value)) {
      return new InvalidParamError(this.fieldName);
    }
    if (this.fieldType === "number" && (typeof value !== "number" || isNaN(value) || value <= 0)) {
      return new InvalidParamError(this.fieldName);
    }
    if (this.fieldType === "positiveInteger" && (typeof value !== "number" || !Number.isInteger(value) || value <= 0 || value > MAX_INT4)) {
      return new InvalidParamError(this.fieldName);
    }
    if (this.fieldType === "boolean" && typeof value !== "boolean") {
      return new InvalidParamError(this.fieldName);
    }
  }
}
