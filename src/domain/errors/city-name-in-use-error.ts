export class CityNameInUseError extends Error {
  constructor() {
    super("Já existe uma cidade com este nome.");
    this.name = "CityNameInUseError";
  }
}
