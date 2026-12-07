export class InvalidDeliverymanAccountRoleError extends Error {
  constructor() {
    super("A conta precisa ter o papel de entregador");
    this.name = "InvalidDeliverymanAccountRoleError";
  }
}
