import { InvalidParamError } from "../../errors";
import { Validation } from "../../protocols/validation";

export class NotNullFieldValidation implements Validation {
  constructor(private readonly fieldName: string) {}

  validate(input: any): Error {
    if (input[this.fieldName] === null) {
      return new InvalidParamError(this.fieldName);
    }
  }
}
