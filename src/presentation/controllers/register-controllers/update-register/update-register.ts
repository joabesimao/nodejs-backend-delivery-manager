import { UpdateRegister } from "../../../../domain/usecases/register/update-register";
import { badRequest, ok, serverError } from "../../../helpers/http/http-helper";
import { mapDomainError } from "../../../helpers/http/map-domain-error";
import { Controller } from "../../../protocols/controller";
import { HttpRequest, HttpResponse } from "../../../protocols/http";
import { Validation } from "../../../protocols/validation";

export class UpdateRegisterController implements Controller {
  constructor(
    private readonly update: UpdateRegister,
    private readonly validation: Validation,
  ) {}

  async handle(httpRequest: HttpRequest): Promise<HttpResponse> {
    try {
      const error = await this.validation.validate(httpRequest.body);
      if (error) {
        return badRequest(error);
      }
      const updateData = await this.update.update(
        httpRequest.params.id,
        httpRequest.body,
      );

      return ok(updateData);
    } catch (error) {
      return mapDomainError(error) ?? serverError(error);
    }
  }
}
