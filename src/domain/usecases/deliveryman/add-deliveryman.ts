import { Deliveryman } from "../../models/deliveryman/deliveryman-model";

export interface AddDeliverymanModel {
  name: string;
  lastName: string;
  numberQualification: string;
  phone: string;
  cpf: string;
  accountId?: number | null;
}

export interface AddDeliveryman {
  add(deliveryman: AddDeliverymanModel): Promise<Deliveryman>;
}
