import {
  InsufficientStockError,
  InvalidOrderItemsError,
  OrderCanceledError,
} from ".";

describe("Order domain errors", () => {
  describe("InsufficientStockError", () => {
    test("Should expose name and generic message without productId", () => {
      const error = new InsufficientStockError();
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("InsufficientStockError");
      expect(error.message).toBe("Estoque insuficiente.");
      expect(error.productId).toBeUndefined();
    });

    test("Should include the productId in the message", () => {
      const error = new InsufficientStockError(7);
      expect(error.message).toBe("Estoque insuficiente para o produto 7.");
      expect(error.productId).toBe(7);
    });
  });

  describe("InvalidOrderItemsError", () => {
    test("Should expose default name and message", () => {
      const error = new InvalidOrderItemsError();
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("InvalidOrderItemsError");
      expect(error.message).toBe(
        "Itens do pedido inválidos: produto inexistente ou inativo.",
      );
    });

    test("Should accept a custom message", () => {
      expect(new InvalidOrderItemsError("custom").message).toBe("custom");
    });
  });

  describe("OrderCanceledError", () => {
    test("Should expose name and message", () => {
      const error = new OrderCanceledError();
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("OrderCanceledError");
      expect(error.message).toBe("Pedido cancelado não pode ser alterado.");
    });
  });
});
