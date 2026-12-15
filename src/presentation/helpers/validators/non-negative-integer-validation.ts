import { InvalidParamError } from "../../errors";
import { Validation } from "../../protocols/validation";
import { MAX_INT4 } from "./optional-field-type-validation";

export class NonNegativeIntegerValidation implements Validation {
  constructor(private readonly fieldName: string) {}
  validate(input: any): Error {
    const value = input[this.fieldName];
    if (value === undefined) {
      return null;
    }
    if (!Number.isInteger(value) || value < 0 || value > MAX_INT4) {
      return new InvalidParamError(this.fieldName);
    }
  }
}
