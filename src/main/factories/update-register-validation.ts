import {
  NestedObjectValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";
import { makeUpdateAddressValidation } from "./update-address-validation";
import { makeUpdateClientValidation } from "./update-client-validation";

export const makeUpdateRegisterValidation = (): ValidationComposite =>
  new ValidationComposite([
    new NestedObjectValidation("client", makeUpdateClientValidation()),
    new NestedObjectValidation("address", makeUpdateAddressValidation()),
  ]);
