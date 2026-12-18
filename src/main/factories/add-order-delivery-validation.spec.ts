import {
  OrderItemsValidation,
  RequireFieldUnlessValidation,
  RequireFieldsValidation,
  ValidationComposite,
} from "../../presentation/helpers/validators";
import { makeAddOrderDeliveryValidation } from "./add-order-delivery-validation";
import { Validation } from "../../presentation/protocols/validation";

jest.mock("../../presentation/helpers/validators/validation-composite");

describe("Add Order validation Factory", () => {
  test("Should call ValidationComposite with all validations", async () => {
    makeAddOrderDeliveryValidation();
    const validations: Validation[] = [
      new RequireFieldsValidation("registerId"),
      new RequireFieldUnlessValidation("amount", "items"),
      new RequireFieldUnlessValidation("quantity", "items"),
      new OrderItemsValidation("items"),
    ];

    expect(ValidationComposite).toHaveBeenCalledWith(validations);
  });
});
