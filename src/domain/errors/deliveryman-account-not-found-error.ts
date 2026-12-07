export class DeliverymanAccountNotFoundError extends Error {
  constructor() {
    super("Conta não encontrada");
    this.name = "DeliverymanAccountNotFoundError";
  }
}
