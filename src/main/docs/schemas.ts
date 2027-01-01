export type Schema = Record<string, unknown>;

export const text: Schema = { type: "string" };
export const integer: Schema = { type: "integer" };
export const decimal: Schema = { type: "number" };
export const flag: Schema = { type: "boolean" };
export const day: Schema = {
  type: "string",
  format: "date",
  example: "2026-12-31",
};
export const instant: Schema = { type: "string", format: "date-time" };
export const nullable = (schema: Schema): Schema => ({
  ...schema,
  nullable: true,
});
export const oneOf = (...values: string[]): Schema => ({
  type: "string",
  enum: values,
});
export const listOf = (items: Schema): Schema => ({ type: "array", items });
export const ref = (name: string): Schema => ({
  $ref: `#/components/schemas/${name}`,
});
export const object = (
  properties: Record<string, Schema>,
  required?: string[],
): Schema => ({
  type: "object",
  ...(required ? { required } : {}),
  properties,
});

export const role = oneOf("admin", "gerente_estoque", "entregador", "user");
export const orderStatus = oneOf(
  "actived",
  "delivered",
  "finished",
  "canceled",
);

const client = { name: text, cpf: text, phone: text };
const clientUpdate = { ...client, status: flag };
const address = {
  street: text,
  neighborhood: text,
  numberHouse: integer,
  reference: text,
  city: text,
};
const deliveryman = {
  name: text,
  lastName: text,
  numberQualification: text,
  phone: text,
  cpf: text,
  accountId: nullable(integer),
};
const vehicle = {
  plate: text,
  model: text,
  brand: nullable(text),
  deliverymanId: nullable(integer),
};
const product = {
  name: text,
  price: decimal,
  description: text,
  category: text,
  subcategory: nullable(text),
  brand: nullable(text),
  model: nullable(text),
  unit: nullable(text),
  barcode: nullable(text),
  status: flag,
  notes: nullable(text),
  stock: integer,
  imageBase64: nullable(text),
  imageMimeType: nullable(text),
  variations: listOf(
    object({ attribute: text, value: text }, ["attribute", "value"]),
  ),
};
const oilChange = {
  vehicleId: integer,
  deliverymanId: integer,
  km: integer,
  changeDate: day,
};
const fuelRefill = {
  vehicleId: integer,
  deliverymanId: integer,
  km: integer,
  liters: decimal,
  pricePerLiter: decimal,
  totalValue: decimal,
  refillDate: day,
};

const withId = (properties: Record<string, Schema>): Schema =>
  object({ id: integer, ...properties });

export const schemas: Record<string, Schema> = {
  Error: object({ error: text }, ["error"]),
  Tokens: object({ accessToken: text, refreshToken: text }),
  Account: withId({
    name: text,
    email: text,
    role,
    active: flag,
    unitStoreId: nullable(integer),
  }),
  Client: withId(clientUpdate),
  ClientInput: object(client, ["name", "cpf", "phone"]),
  ClientUpdate: object(clientUpdate),
  Address: withId(address),
  AddressInput: object(address, [
    "street",
    "neighborhood",
    "numberHouse",
    "city",
  ]),
  AddressUpdate: object(address),
  RegisterInput: object(
    { client: ref("ClientInput"), address: ref("AddressInput") },
    ["client", "address"],
  ),
  RegisterUpdate: object({
    client: ref("ClientUpdate"),
    address: ref("AddressUpdate"),
  }),
  City: withId({ name: text }),
  CityInput: object({ name: text }, ["name"]),
  CityUpdate: object({ name: text }),
  Neighborhood: withId({ name: text, cityId: integer }),
  NeighborhoodInput: object({ name: text, cityId: integer }, [
    "name",
    "cityId",
  ]),
  NeighborhoodUpdate: object({ name: text, cityId: integer }),
  Deliveryman: withId(deliveryman),
  DeliverymanInput: object(deliveryman, [
    "name",
    "lastName",
    "numberQualification",
    "phone",
    "cpf",
  ]),
  DeliverymanUpdate: object(deliveryman),
  Vehicle: withId(vehicle),
  VehicleInput: object(vehicle, ["plate", "model"]),
  VehicleUpdate: object(vehicle),
  Product: withId(product),
  ProductInput: object(product, ["name", "price", "description", "category"]),
  ProductUpdate: object(product),
  OilChange: withId({ ...oilChange, nextChangeKm: integer }),
  OilChangeInput: object(oilChange, [
    "vehicleId",
    "deliverymanId",
    "km",
    "changeDate",
  ]),
  OilChangeUpdate: object(oilChange),
  FuelRefill: withId({
    ...fuelRefill,
    previousKm: nullable(integer),
    kmDriven: nullable(integer),
  }),
  FuelRefillInput: object(fuelRefill, Object.keys(fuelRefill)),
  FuelRefillUpdate: object(fuelRefill),
  OrderInput: {
    ...object(
      {
        registerId: integer,
        deliverymanId: nullable(integer),
        amount: decimal,
        quantity: text,
        items: listOf(
          object({ productId: integer, quantity: integer }, [
            "productId",
            "quantity",
          ]),
        ),
      },
      ["registerId"],
    ),
    description:
      "Com items, o valor é calculado pelos produtos e o estoque é baixado. Sem items, amount e quantity são obrigatórios.",
  },
  OrderUpdate: object({
    status: orderStatus,
    amount: decimal,
    quantity: text,
    deliverymanId: nullable(integer),
  }),
  ChatMessageInput: object({
    unitStoreId: integer,
    text: nullable(text),
    imageBase64: nullable(text),
    imageMimeType: nullable(text),
  }),
};
