import { DbUpdateOrderDelivery } from "./db-update-order-delivery";
import { OrderDeliveryModel } from "../../../../domain/models/order-delivery/order-delivery";
import { UpdateOrderDeliveryModel } from "../../../../domain/models/order-delivery/update-order-delivery";
import { UpdateOrderDeliveryRepository } from "../../../protocols/db/order-delivery/update-order-delivery";
import { LoadOrderDeliveryByIdRepository } from "../../../protocols/db/order-delivery/load-order-delivery";
import {
  AccessDeniedError,
  NotFoundError,
  OrderCanceledError,
  OrderFieldChangeDeniedError,
  OrderStatusTransitionError,
} from "../../../../domain/errors";

const makeFakeUpdateOrderDelivery = (): UpdateOrderDeliveryModel => ({
  amount: 1,
  quantity: "1",
});

const makeFakeOrderDelivery = (): OrderDeliveryModel => ({
  id: 2,
  status: "actived",
  register: {
    id: 2,
    client: {
      name: "any_name",
      cpf: "any_cpf",
      phone: "any_number",
    },
    address: {
      street: "any_street",
      neighborhood: "any_neighborhood",
      numberHouse: 1,
      reference: "any_reference",
      city: "any_city",
    },
  },
  amount: 2,
  quantity: "2",
  data: new Date("2010-10-10"),
});

interface SutTypes {
  sut: DbUpdateOrderDelivery;
  updateOrderDeliveryRepositoryStub: UpdateOrderDeliveryRepository;
  loadOrderDeliveryByIdRepositoryStub: LoadOrderDeliveryByIdRepository;
}

const makeCurrentOrder = (): OrderDeliveryModel => ({
  ...makeFakeOrderDelivery(),
  amount: 50,
  deliveryman: {
    id: 7,
    name: "any_name",
    lastName: "any_last_name",
    numberQualification: "any_qualification",
    phone: "any_phone",
  },
});

const makeLoadByIdRepositoryStub = (): LoadOrderDeliveryByIdRepository => {
  class LoadOrderDeliveryByIdRepositoryStub
    implements LoadOrderDeliveryByIdRepository {
    async getOneOrderOfDelivery(): Promise<OrderDeliveryModel> {
      return makeCurrentOrder();
    }
  }
  return new LoadOrderDeliveryByIdRepositoryStub();
};

const makeUpdateRepositoryStub = (): UpdateOrderDeliveryRepository => {
  class UpdateOrderDeliveryRepositoryStub
    implements UpdateOrderDeliveryRepository {
    async updateOrder(
      id: number,
      info: UpdateOrderDeliveryModel
    ): Promise<OrderDeliveryModel> {
      return await new Promise((resolve) => resolve(makeFakeOrderDelivery()));
    }
  }
  return new UpdateOrderDeliveryRepositoryStub();
};

const makeSut = (): SutTypes => {
  const updateOrderDeliveryRepositoryStub = makeUpdateRepositoryStub();
  const loadOrderDeliveryByIdRepositoryStub = makeLoadByIdRepositoryStub();
  const sut = new DbUpdateOrderDelivery(
    updateOrderDeliveryRepositoryStub,
    loadOrderDeliveryByIdRepositoryStub,
    ["admin", "gerente_estoque", "user"]
  );
  return {
    sut,
    updateOrderDeliveryRepositoryStub,
    loadOrderDeliveryByIdRepositoryStub,
  };
};

describe("DbUpdateOrderDelivery", () => {
  test("Should call UpdateOrderDeliveryRepository", async () => {
    const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
    const loadAllSpy = jest.spyOn(
      updateOrderDeliveryRepositoryStub,
      "updateOrder"
    );
    await sut.update(1, makeFakeUpdateOrderDelivery());
    expect(loadAllSpy).toHaveBeenCalled();
  });

  test("Should return one orderDelivery on success", async () => {
    const { sut } = makeSut();

    const registerUpdated = await sut.update(1, makeFakeUpdateOrderDelivery());
    expect(registerUpdated).toEqual(makeFakeOrderDelivery());
  });

  test("Should throw if UpdateOrderDeliveryRepository throws", async () => {
    const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
    jest
      .spyOn(updateOrderDeliveryRepositoryStub, "updateOrder")
      .mockReturnValueOnce(
        new Promise((resolve, reject) => reject(new Error()))
      );
    const promise = sut.update(2, makeFakeUpdateOrderDelivery());
    await expect(promise).rejects.toThrow();
  });

  describe("entregador", () => {
    const makeInfo = (
      overrides: Partial<UpdateOrderDeliveryModel> = {}
    ): UpdateOrderDeliveryModel => ({
      quantity: "2",
      amount: 50,
      deliverymanId: 7,
      status: "finished",
      accountId: 3,
      accountRole: "entregador",
      ...overrides,
    });

    test("Should propagate NotFoundError from the scoped load and not update", async () => {
      const {
        sut,
        loadOrderDeliveryByIdRepositoryStub,
        updateOrderDeliveryRepositoryStub,
      } = makeSut();
      jest
        .spyOn(loadOrderDeliveryByIdRepositoryStub, "getOneOrderOfDelivery")
        .mockRejectedValueOnce(new NotFoundError());
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(sut.update(2, makeInfo())).rejects.toThrow(NotFoundError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should load the current order with the requester scope", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub } = makeSut();
      const loadSpy = jest.spyOn(
        loadOrderDeliveryByIdRepositoryStub,
        "getOneOrderOfDelivery"
      );
      await sut.update(2, makeInfo());
      expect(loadSpy).toHaveBeenCalledWith(2, 3);
    });

    test("Should allow finishing when amount and deliveryman are unchanged", async () => {
      const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await sut.update(2, makeInfo());
      expect(updateSpy).toHaveBeenCalledWith(2, makeInfo());
    });

    test("Should throw OrderFieldChangeDeniedError if the amount changes", async () => {
      const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(sut.update(2, makeInfo({ amount: 1 }))).rejects.toThrow(
        OrderFieldChangeDeniedError
      );
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should throw OrderFieldChangeDeniedError if the deliveryman changes", async () => {
      const { sut } = makeSut();
      await expect(sut.update(2, makeInfo({ deliverymanId: 8 }))).rejects.toThrow(
        OrderFieldChangeDeniedError
      );
    });

    test("Should throw OrderFieldChangeDeniedError when assigning a deliveryman to an order without one", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub } = makeSut();
      jest
        .spyOn(loadOrderDeliveryByIdRepositoryStub, "getOneOrderOfDelivery")
        .mockResolvedValueOnce({ ...makeCurrentOrder(), deliveryman: undefined });
      await expect(sut.update(2, makeInfo({ deliverymanId: 7 }))).rejects.toThrow(
        OrderFieldChangeDeniedError
      );
    });

    test("Should allow a status-only update", async () => {
      const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      const info = makeInfo({ amount: undefined, deliverymanId: undefined });
      await sut.update(2, info);
      expect(updateSpy).toHaveBeenCalledWith(2, info);
    });
  });

  test("Should allow other roles to change amount and deliveryman", async () => {
    const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
    const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
    const info: UpdateOrderDeliveryModel = {
      amount: 1,
      quantity: "1",
      deliverymanId: 8,
      accountRole: "user",
    };
    await sut.update(2, info);
    expect(updateSpy).toHaveBeenCalledWith(2, info);
  });

  describe("status transitions", () => {
    const mockCurrentStatus = (
      stub: LoadOrderDeliveryByIdRepository,
      status: OrderDeliveryModel["status"]
    ): void => {
      jest
        .spyOn(stub, "getOneOrderOfDelivery")
        .mockResolvedValueOnce({ ...makeCurrentOrder(), status });
    };

    test.each([
      ["actived", "delivered"],
      ["actived", "finished"],
      ["delivered", "finished"],
      ["delivered", "delivered"],
    ] as const)("Should allow %s -> %s", async (from, to) => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrentStatus(loadOrderDeliveryByIdRepositoryStub, from);
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await sut.update(2, { status: to, accountRole: "admin" });
      expect(updateSpy).toHaveBeenCalled();
    });

    test.each([
      ["delivered", "actived"],
      ["finished", "actived"],
      ["finished", "delivered"],
      ["finished", "finished"],
      ["finished", undefined],
    ] as const)("Should reject %s -> %s", async (from, to) => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrentStatus(loadOrderDeliveryByIdRepositoryStub, from);
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(
        sut.update(2, { status: to, quantity: "3", accountRole: "admin" })
      ).rejects.toThrow(OrderStatusTransitionError);
      expect(updateSpy).not.toHaveBeenCalled();
    });
  });

  describe("cancellation and itemized orders", () => {
    const mockCurrent = (
      stub: LoadOrderDeliveryByIdRepository,
      overrides: Partial<OrderDeliveryModel>
    ): void => {
      jest
        .spyOn(stub, "getOneOrderOfDelivery")
        .mockResolvedValueOnce({ ...makeCurrentOrder(), ...overrides });
    };

    const makeItems = (): OrderDeliveryModel["items"] => [
      { id: 1, productId: 3, productName: "any_product", quantity: 2, unitPrice: 10 },
    ];

    test.each(["actived", "delivered"] as const)(
      "Should allow an admin to cancel a %s order",
      async (from) => {
        const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
        mockCurrent(loadOrderDeliveryByIdRepositoryStub, { status: from });
        const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
        await sut.update(2, { status: "canceled", accountRole: "admin" });
        expect(updateSpy).toHaveBeenCalledWith(2, { status: "canceled", accountRole: "admin" });
      }
    );

    test("Should throw AccessDeniedError when canceling without accountRole", async () => {
      const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(sut.update(2, { status: "canceled" })).rejects.toThrow(AccessDeniedError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test.each(["finished", "canceled"] as const)(
      "Should throw AccessDeniedError, not a status error, when an entregador cancels a %s order",
      async (from) => {
        const { sut, loadOrderDeliveryByIdRepositoryStub } = makeSut();
        mockCurrent(loadOrderDeliveryByIdRepositoryStub, { status: from });
        await expect(
          sut.update(2, { status: "canceled", accountRole: "entregador" })
        ).rejects.toThrow(AccessDeniedError);
      }
    );

    test("Should throw OrderFieldChangeDeniedError with a specific message when changing the quantity of an itemized order", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { items: makeItems() });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(
        sut.update(2, { quantity: "99", accountRole: "admin" })
      ).rejects.toThrow("Não é possível alterar valor ou quantidade de pedido com itens.");
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should allow sending the same quantity for an itemized order", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { items: makeItems() });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await sut.update(2, { quantity: "2", accountRole: "admin" });
      expect(updateSpy).toHaveBeenCalled();
    });

    test("Should throw AccessDeniedError when an entregador tries to cancel", async () => {
      const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(
        sut.update(2, { status: "canceled", accountRole: "entregador" })
      ).rejects.toThrow(AccessDeniedError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should throw OrderStatusTransitionError when canceling a finished order", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { status: "finished" });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(
        sut.update(2, { status: "canceled", accountRole: "admin" })
      ).rejects.toThrow(OrderStatusTransitionError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test.each([
      ["canceling again", { status: "canceled" as const }],
      ["moving to delivered", { status: "delivered" as const }],
      ["updating only the quantity", { quantity: "9" }],
      ["updating with no fields", {}],
    ])("Should throw OrderCanceledError for a canceled order when %s", async (_, info) => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { status: "canceled" });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(
        sut.update(2, { ...info, accountRole: "admin" })
      ).rejects.toThrow(OrderCanceledError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should throw OrderCanceledError before the entregador field check", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { status: "canceled" });
      await expect(
        sut.update(2, { amount: 999, accountRole: "entregador" })
      ).rejects.toThrow(OrderCanceledError);
    });

    test("Should throw OrderFieldChangeDeniedError when changing the amount of an itemized order", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { items: makeItems() });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await expect(
        sut.update(2, { amount: 51, accountRole: "admin" })
      ).rejects.toThrow(OrderFieldChangeDeniedError);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    test("Should allow an itemized order update when the amount is unchanged", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { items: makeItems() });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await sut.update(2, { amount: 50, status: "delivered", accountRole: "admin" });
      expect(updateSpy).toHaveBeenCalled();
    });

    test("Should allow an itemized order update when only the status is given", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { items: makeItems() });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await sut.update(2, { status: "delivered", accountRole: "admin" });
      expect(updateSpy).toHaveBeenCalled();
    });

    test("Should allow changing the amount of an order with an empty items list", async () => {
      const { sut, loadOrderDeliveryByIdRepositoryStub, updateOrderDeliveryRepositoryStub } = makeSut();
      mockCurrent(loadOrderDeliveryByIdRepositoryStub, { items: [] });
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await sut.update(2, { amount: 80, accountRole: "admin" });
      expect(updateSpy).toHaveBeenCalled();
    });

    test("Should allow changing the amount of an order without items", async () => {
      const { sut, updateOrderDeliveryRepositoryStub } = makeSut();
      const updateSpy = jest.spyOn(updateOrderDeliveryRepositoryStub, "updateOrder");
      await sut.update(2, { amount: 80, accountRole: "admin" });
      expect(updateSpy).toHaveBeenCalled();
    });
  });
});
