import {
  ValidationComposite,
  OptionalFieldTypeValidation,
} from "../../presentation/helpers/validators";
import { makeUpdateDeliverymanValidation } from "./update-deliveryman-validation";

jest.mock("../../presentation/helpers/validators/validation-composite");

describe("Update Deliveryman validation Factory", () => {
  test("Should call ValidationComposite with all validations", () => {
    makeUpdateDeliverymanValidation();
    expect(ValidationComposite).toHaveBeenCalledWith([
      new OptionalFieldTypeValidation("accountId", "positiveInteger"),
    ]);
  });
});
