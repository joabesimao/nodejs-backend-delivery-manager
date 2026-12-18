import {
  NotNullFieldValidation,
  OptionalFieldTypeValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";
import { Validation } from "../../presentation/protocols/validation";

const CLIENT_FIELDS = [
  ["name", "string"],
  ["cpf", "string"],
  ["phone", "string"],
  ["status", "boolean"],
] as const;

export const makeUpdateClientValidation = (): ValidationComposite => {
  const validations: Validation[] = [];
  for (const [field, type] of CLIENT_FIELDS) {
    validations.push(new NotNullFieldValidation(field));
    validations.push(new OptionalFieldTypeValidation(field, type));
  }
  return new ValidationComposite(validations);
};
