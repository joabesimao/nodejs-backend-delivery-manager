export class InvalidOrderItemsError extends Error {
  constructor(message = "Itens do pedido inválidos: produto inexistente ou inativo.") {
    super(message);
    this.name = "InvalidOrderItemsError";
  }
}
