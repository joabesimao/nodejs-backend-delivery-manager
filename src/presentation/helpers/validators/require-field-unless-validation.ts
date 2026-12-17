import { Validation } from "../../protocols/validation";
import { RequireFieldsValidation } from "./require-field-validation";

export class RequireFieldUnlessValidation implements Validation {
  private readonly requireField: RequireFieldsValidation;

  constructor(
    fieldName: string,
    private readonly alternativeField: string,
  ) {
    this.requireField = new RequireFieldsValidation(fieldName);
  }

  validate(input: any): Error {
    if (input[this.alternativeField] !== undefined) {
      return null;
    }
    return this.requireField.validate(input);
  }
}
