import { Controller } from "../../../protocols/controller";
import { LoadClients } from "../../../../domain/usecases/client/load-client";
import { HttpRequest, HttpResponse } from "../../../protocols/http";
import { ok, serverError } from "../../../helpers/http/http-helper";

export class LoadClientController implements Controller {
  constructor(private readonly loadClient: LoadClients) {}
  async handle(httpRequest: HttpRequest): Promise<HttpResponse> {
    try {
      const clients = await this.loadClient.load();
      return ok(clients);
    } catch (error) {
      return serverError(error);
    }
  }
}
