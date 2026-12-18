import { RegisterModel } from "../register/register-model";
import { Deliveryman } from "../deliveryman/deliveryman-model";

export type OrderStatus = "actived" | "delivered" | "finished" | "canceled";

export interface OrderDeliveryItemModel {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderDeliveryModel {
  id: number;
  register: RegisterModel;
  deliveryman?: Deliveryman;
  quantity: string;
  amount: number;
  data: Date;
  receivedAt?: Date;
  finishedAt?: Date;
  status: OrderStatus;
  items?: OrderDeliveryItemModel[];
}
