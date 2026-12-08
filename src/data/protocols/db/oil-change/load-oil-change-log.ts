import { OilChangeLog } from "../../../../domain/models/oil-change/oil-change-log-model";
import { LoadOilChangeLogParams } from "../../../../domain/usecases/oil-change/load-oil-change-log";

export type LoadOilChangeLogRepositoryParams = LoadOilChangeLogParams & { vehicleDeliverymanId?: number };

export interface LoadOilChangeLogRepository {
  loadAll(params?: LoadOilChangeLogRepositoryParams): Promise<OilChangeLog[]>;
}
