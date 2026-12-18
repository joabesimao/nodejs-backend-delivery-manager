import { UpdateAddress } from "../../../../domain/usecases/address/update-address";
import { badRequest, ok, serverError } from "../../../helpers/http/http-helper";
import { Controller } from "../../../protocols/controller";
import { HttpRequest, HttpResponse } from "../../../protocols/http";
import { Validation } from "../../../protocols/validation";

export class UpdateAddressController implements Controller {
  constructor(
    private readonly updateAddress: UpdateAddress,
    private readonly validation: Validation
  ) {}

  async handle(httpRequest: HttpRequest): Promise<HttpResponse> {
    try {
      const error = await this.validation.validate(httpRequest.body);
      if (error) {
        return badRequest(error);
      }
      const updateAddress = await this.updateAddress.update(
        httpRequest.params.id,
        httpRequest.body
      );
      return ok(updateAddress);
    } catch (error) {
      return serverError(error);
    }
  }
}
