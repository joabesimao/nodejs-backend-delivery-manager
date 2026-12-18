import { OrderDeliveryModel } from "../../models/order-delivery/order-delivery";

export interface AddOrderItemInput {
  productId: number;
  quantity: number;
}

export interface AddOrderDeliveryModel {
  registerId: number;
  deliverymanId?: number;
  quantity?: string;
  amount?: number;
  items?: AddOrderItemInput[];
  accountId?: number;
}

export interface AddOrderDelivery {
  addOrderDelivery(
    orderDelivery: AddOrderDeliveryModel,
  ): Promise<OrderDeliveryModel>;
}
