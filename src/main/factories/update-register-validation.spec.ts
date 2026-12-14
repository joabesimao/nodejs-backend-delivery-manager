import { InvalidParamError } from "../../presentation/errors";
import { makeUpdateAddressValidation } from "./update-address-validation";
import { makeUpdateClientValidation } from "./update-client-validation";
import { makeUpdateRegisterValidation } from "./update-register-validation";

const makeValidClient = () => ({
  name: "any_name",
  cpf: "12345678900",
  phone: "11999999999",
});

const makeValidAddress = () => ({
  street: "any_street",
  neighborhood: "any_neighborhood",
  city: "any_city",
  numberHouse: 120,
  reference: "",
});

describe("Update Client validation Factory", () => {
  test.each([[{}], [makeValidClient()], [{ status: false }], [{ name: "new_name" }]])(
    "Should accept a valid partial body %#",
    async (body) => {
      expect(await makeUpdateClientValidation().validate(body)).toBeFalsy();
    },
  );

  test.each([
    ["name", { name: null }],
    ["name", { name: "  " }],
    ["cpf", { cpf: 123 }],
    ["phone", { phone: null }],
    ["status", { status: "true" }],
  ])("Should reject an invalid %s", async (field, body) => {
    expect(await makeUpdateClientValidation().validate(body)).toEqual(new InvalidParamError(field));
  });
});

describe("Update Address validation Factory", () => {
  test.each([[{}], [makeValidAddress()], [{ numberHouse: "45" }], [{ reference: "perto da praça" }]])(
    "Should accept a valid partial body %#",
    async (body) => {
      expect(await makeUpdateAddressValidation().validate(body)).toBeFalsy();
    },
  );

  test.each([
    ["street", { street: "" }],
    ["neighborhood", { neighborhood: null }],
    ["city", { city: 1 }],
    ["numberHouse", { numberHouse: "abc" }],
    ["numberHouse", { numberHouse: null }],
    ["reference", { reference: null }],
  ])("Should reject an invalid %s", async (field, body) => {
    expect(await makeUpdateAddressValidation().validate(body)).toEqual(new InvalidParamError(field));
  });
});

describe("Update Register validation Factory", () => {
  test("Should accept the body sent by the client edit screen", async () => {
    const body = { client: makeValidClient(), address: makeValidAddress() };
    expect(await makeUpdateRegisterValidation().validate(body)).toBeFalsy();
  });

  test("Should accept a body with only one of the nested objects", async () => {
    expect(await makeUpdateRegisterValidation().validate({ client: { name: "x" } })).toBeFalsy();
    expect(await makeUpdateRegisterValidation().validate({ address: { city: "x" } })).toBeFalsy();
  });

  test.each([
    ["client", { client: null }],
    ["address", { address: "any" }],
    ["cpf", { client: { cpf: null } }],
    ["numberHouse", { address: { numberHouse: -1 } }],
  ])("Should reject an invalid %s", async (field, body) => {
    expect(await makeUpdateRegisterValidation().validate(body)).toEqual(new InvalidParamError(field));
  });
});
