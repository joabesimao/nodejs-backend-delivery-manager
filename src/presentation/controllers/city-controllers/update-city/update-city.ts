import { UpdateCity } from "../../../../domain/usecases/city/update-city";
import { badRequest, ok, serverError } from "../../../helpers/http/http-helper";
import { mapDomainError } from "../../../helpers/http/map-domain-error";
import { Controller } from "../../../protocols/controller";
import { HttpRequest, HttpResponse } from "../../../protocols/http";
import { Validation } from "../../../protocols/validation";

export class UpdateCityController implements Controller {
  constructor(
    private readonly updateCity: UpdateCity,
    private readonly validation: Validation
  ) {}

  async handle(httpRequest: HttpRequest): Promise<HttpResponse> {
    try {
      const error = await this.validation.validate(httpRequest.body);
      if (error) {
        return badRequest(error);
      }
      const { id } = httpRequest.params;
      const { name } = httpRequest.body;
      const result = await this.updateCity.update(Number(id), {
        ...(name !== undefined && { name: name.trim() }),
      });
      return ok(result);
    } catch (error) {
      return mapDomainError(error) ?? serverError(error);
    }
  }
}
