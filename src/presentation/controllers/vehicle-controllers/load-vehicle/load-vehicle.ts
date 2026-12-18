import { LoadVehicle } from "../../../../domain/usecases/vehicle/load-vehicle";
import { ok, serverError } from "../../../helpers/http/http-helper";
import { Controller } from "../../../protocols/controller";
import { HttpRequest, HttpResponse } from "../../../protocols/http";

export class LoadVehicleController implements Controller {
  constructor(private readonly loadVehicle: LoadVehicle) {}
  async handle(httpRequest: HttpRequest): Promise<HttpResponse> {
    try {
      const vehicles = await this.loadVehicle.load({ actorAccountId: Number(httpRequest.actor?.id) || undefined });
      return ok(vehicles);
    } catch (error) {
      return serverError(error);
    }
  }
}
