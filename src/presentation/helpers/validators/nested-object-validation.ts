import { InvalidParamError } from "../../errors";
import { Validation } from "../../protocols/validation";

export class NestedObjectValidation implements Validation {
  constructor(
    private readonly fieldName: string,
    private readonly validation: Validation,
  ) {}

  async validate(input: any): Promise<Error> {
    const value = input[this.fieldName];
    if (value === undefined) return;
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return new InvalidParamError(this.fieldName);
    }
    return await this.validation.validate(value);
  }
}
