export class OrderCanceledError extends Error {
  constructor() {
    super("Pedido cancelado não pode ser alterado.");
    this.name = "OrderCanceledError";
  }
}
