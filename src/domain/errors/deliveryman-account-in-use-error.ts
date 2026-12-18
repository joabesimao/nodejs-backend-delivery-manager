export class DeliverymanAccountInUseError extends Error {
  constructor() {
    super("Esta conta já está vinculada a outro entregador");
    this.name = "DeliverymanAccountInUseError";
  }
}
