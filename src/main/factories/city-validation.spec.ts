import { InvalidParamError, MissingParamError } from "../../presentation/errors";
import { makeAddCityValidation } from "./add-city-validation";
import { makeUpdateCityValidation } from "./update-city-validation";

describe("Add City validation Factory", () => {
  test("Should accept a valid name", async () => {
    expect(await makeAddCityValidation().validate({ name: "Fortaleza" })).toBeFalsy();
  });

  test.each([[{}], [{ name: null }], [{ name: "   " }]])(
    "Should return MissingParamError if name is missing %#",
    async (body) => {
      expect(await makeAddCityValidation().validate(body)).toEqual(new MissingParamError("name"));
    },
  );

  test("Should return InvalidParamError if name is not a string", async () => {
    expect(await makeAddCityValidation().validate({ name: 1 })).toEqual(new InvalidParamError("name"));
  });
});

describe("Update City validation Factory", () => {
  test.each([[{}], [{ name: "Fortaleza" }]])("Should accept a valid body %#", async (body) => {
    expect(await makeUpdateCityValidation().validate(body)).toBeFalsy();
  });

  test.each([[{ name: null }], [{ name: "" }], [{ name: 1 }]])(
    "Should return InvalidParamError if name is invalid %#",
    async (body) => {
      expect(await makeUpdateCityValidation().validate(body)).toEqual(new InvalidParamError("name"));
    },
  );
});
