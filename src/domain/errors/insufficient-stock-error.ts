export class InsufficientStockError extends Error {
  constructor(readonly productId?: number) {
    super(
      productId === undefined
        ? "Estoque insuficiente."
        : `Estoque insuficiente para o produto ${productId}.`,
    );
    this.name = "InsufficientStockError";
  }
}
