import {
  OrderItemsValidation,
  RequireFieldUnlessValidation,
  RequireFieldsValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";
import { Validation } from "../../presentation/protocols/validation";

export const makeAddOrderDeliveryValidation = (): ValidationComposite => {
  const validations: Validation[] = [
    new RequireFieldsValidation("registerId"),
    new RequireFieldUnlessValidation("amount", "items"),
    new RequireFieldUnlessValidation("quantity", "items"),
    new OrderItemsValidation("items"),
  ];
  return new ValidationComposite(validations);
};
