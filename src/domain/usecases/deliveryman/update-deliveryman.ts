import { Deliveryman } from "../../models/deliveryman/deliveryman-model";

export interface UpdateDeliverymanModel {
  name?: string;
  lastName?: string;
  phone?: string;
  numberQualification?: string;
  accountId?: number | null;
}

export interface UpdateDeliveryman {
  update(id: number, data: UpdateDeliverymanModel): Promise<Deliveryman>;
}
