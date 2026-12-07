import {
  OptionalFieldTypeValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";
import { Validation } from "../../presentation/protocols/validation";

export const makeUpdateDeliverymanValidation = (): ValidationComposite => {
  const validations: Validation[] = [new OptionalFieldTypeValidation("accountId", "positiveInteger")];
  return new ValidationComposite(validations);
};
