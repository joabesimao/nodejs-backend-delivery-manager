import {
  OptionalFieldTypeValidation,
  RequireFieldsValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";

export const makeAddCityValidation = (): ValidationComposite =>
  new ValidationComposite([
    new RequireFieldsValidation("name"),
    new OptionalFieldTypeValidation("name", "string"),
  ]);
