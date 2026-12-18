import {
  ValidationComposite,
  RequireFieldsValidation,
  OptionalFieldTypeValidation,
  CpfDuplicateValidation,
  QualificationDuplicateValidation,
} from "../../presentation/helpers/validators";
import { makeAddDeliverymanValidation } from "./add-deliveryman-validation";
import { Validation } from "../../presentation/protocols/validation";

jest.mock("../../presentation/helpers/validators/validation-composite");

const repositoryStub = {
  existsByCpf: jest.fn().mockResolvedValue(false),
  existsByNumberQualification: jest.fn().mockResolvedValue(false),
};

jest.mock("./repositories", () => ({
  makeDeliverymanRepository: () => repositoryStub,
}));

describe("Add Deliveryman validation Factory", () => {
  test("Should call ValidationComposite with all validations", () => {
    makeAddDeliverymanValidation();
    const validations: Validation[] = [];
    for (const field of ["name", "lastName", "numberQualification", "phone", "cpf"]) {
      validations.push(new RequireFieldsValidation(field));
    }
    validations.push(new OptionalFieldTypeValidation("accountId", "positiveInteger"));
    validations.push(new CpfDuplicateValidation(repositoryStub));
    validations.push(new QualificationDuplicateValidation(repositoryStub));
    expect(ValidationComposite).toHaveBeenCalledWith(validations);
  });
});
