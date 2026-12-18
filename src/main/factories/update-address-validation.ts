import {
  NotNullFieldValidation,
  OptionalFieldTypeValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";
import { Validation } from "../../presentation/protocols/validation";

const ADDRESS_FIELDS = [
  ["street", "string"],
  ["neighborhood", "string"],
  ["city", "string"],
  ["numberHouse", "houseNumber"],
  ["reference", "text"],
] as const;

export const makeUpdateAddressValidation = (): ValidationComposite => {
  const validations: Validation[] = [];
  for (const [field, type] of ADDRESS_FIELDS) {
    validations.push(new NotNullFieldValidation(field));
    validations.push(new OptionalFieldTypeValidation(field, type));
  }
  return new ValidationComposite(validations);
};
