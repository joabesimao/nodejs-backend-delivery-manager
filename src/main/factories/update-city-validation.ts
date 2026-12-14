import {
  NotNullFieldValidation,
  OptionalFieldTypeValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";

export const makeUpdateCityValidation = (): ValidationComposite =>
  new ValidationComposite([
    new NotNullFieldValidation("name"),
    new OptionalFieldTypeValidation("name", "string"),
  ]);
