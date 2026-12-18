import { InvalidParamError } from "../../presentation/errors";
import { makeAddProductValidation } from "./add-product-validation";
import { makeUpdateProductValidation } from "./update-product-validation";

jest.mock("./repositories", () => ({
  makeProductRepository: () => ({ existsByBarcode: jest.fn().mockResolvedValue(false) }),
}));

const makeAddBody = (extra: object = {}) => ({
  name: "any_name",
  price: 10,
  description: "any_description",
  category: "any_category",
  ...extra,
});

describe("Product validations - stock", () => {
  describe("add", () => {
    test("Should accept body without stock", async () => {
      expect(await makeAddProductValidation().validate(makeAddBody())).toBeFalsy();
    });

    test.each([0, 10])("Should accept stock %p", async (stock) => {
      expect(await makeAddProductValidation().validate(makeAddBody({ stock }))).toBeFalsy();
    });

    test.each([null, -1, 1.5, "5", 2147483648])("Should return InvalidParamError for stock %p", async (stock) => {
      const error = await makeAddProductValidation().validate(makeAddBody({ stock }));
      expect(error).toEqual(new InvalidParamError("stock"));
    });
  });

  describe("update", () => {
    test("Should accept body without stock", async () => {
      expect(await makeUpdateProductValidation().validate({ name: "x" })).toBeFalsy();
    });

    test.each([0, 10])("Should accept stock %p", async (stock) => {
      expect(await makeUpdateProductValidation().validate({ stock })).toBeFalsy();
    });

    test.each([null, -1, 1.5, "5", 2147483648])("Should return InvalidParamError for stock %p", async (stock) => {
      const error = await makeUpdateProductValidation().validate({ stock });
      expect(error).toEqual(new InvalidParamError("stock"));
    });
  });
});
