export class OrderFieldChangeDeniedError extends Error {
  constructor(message = "Entregador não pode alterar o valor nem o entregador da entrega.") {
    super(message);
    this.name = "OrderFieldChangeDeniedError";
  }
}
