import { Controller } from "../../presentation/protocols/controller";
import { DbUpdateCity } from "../../data/usecases/city-usecases/update-city/db-update-city";
import { UpdateCityController } from "../../presentation/controllers/city-controllers/update-city/update-city";
import { makeCityRepository } from "./repositories";
import { makeUpdateCityValidation } from "./update-city-validation";

export const makeUpdateCityController = (): Controller => {
  const cityRepository = makeCityRepository();
  const updateCity = new DbUpdateCity(cityRepository);
  return new UpdateCityController(updateCity, makeUpdateCityValidation());
};
