import { LoadAddress } from "../../../../domain/usecases/address/load-address";
import { ok, serverError } from "../../../helpers/http/http-helper";
import { Controller } from "../../../protocols/controller";
import { HttpRequest, HttpResponse } from "../../../protocols/http";

export class LoadAddressController implements Controller {
  constructor(private readonly loadAddress: LoadAddress) {}
  async handle(httpRequest: HttpRequest): Promise<HttpResponse> {
    try {
      const addressList = await this.loadAddress.load();
      return ok(addressList);
    } catch (error) {
      return serverError(error);
    }
  }
}
