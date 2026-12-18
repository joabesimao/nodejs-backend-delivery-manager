import { UpdateClient } from "../../../../domain/usecases/client/update-client";
import { badRequest, ok, serverError } from "../../../helpers/http/http-helper";
import { mapDomainError } from "../../../helpers/http/map-domain-error";
import { Controller } from "../../../protocols/controller";
import { HttpRequest, HttpResponse } from "../../../protocols/http";
import { Validation } from "../../../protocols/validation";

export class UpdateClientController implements Controller {
  constructor(
    private readonly updateClient: UpdateClient,
    private readonly validation: Validation
  ) {}

  async handle(httpRequest: HttpRequest): Promise<HttpResponse> {
    try {
      const error = await this.validation.validate(httpRequest.body);
      if (error) {
        return badRequest(error);
      }
      const updateClient = await this.updateClient.update(
        httpRequest.params.id,
        httpRequest.body
      );
      return ok(updateClient);
    } catch (error) {
      return mapDomainError(error) ?? serverError(error);
    }
  }
}
