import { PrismaClient } from "@prisma/client";
import { AddAddressRepository } from "../../../../data/protocols/db/address/add-address";
import { DeleteAddressRepository } from "../../../../data/protocols/db/address/delete-address";
import { LoadAddressRepository } from "../../../../data/protocols/db/address/load-address";
import { UpdateAddressRepository } from "../../../../data/protocols/db/address/update-address";
import { Address } from "../../../../domain/models/register/address-model";
import { AddAddressModel } from "../../../../domain/usecases/address/add-address";
import { UpdateAddressModel } from "../../../../domain/usecases/address/update-address";
import { pickDefined } from "../helpers/pick-defined";
import { rethrowDeleteError } from "../helpers/prisma-errors";

const ADDRESS_FIELDS = ["street", "neighborhood", "city", "numberHouse", "reference"] as const;

export class AddressMysqlRepository
  implements
    AddAddressRepository,
    LoadAddressRepository,
    UpdateAddressRepository,
    DeleteAddressRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async add(address: AddAddressModel): Promise<Address> {
    const createAddress = await this.prisma.address.create({
      data: {
        street: address.street,
        neighborhood: address.neighborhood,
        city: address.city,
        numberHouse: address.numberHouse,
        reference: address.reference,
      },
    });
    return createAddress;
  }

  async loadAll(): Promise<Address[]> {
    const loadAllAddress = await this.prisma.address.findMany();
    return loadAllAddress;
  }

  async update(id: number, infoToUpdate: UpdateAddressModel): Promise<Address> {
    const { numberHouse, ...data } = pickDefined(infoToUpdate, ADDRESS_FIELDS);
    return await this.prisma.address.update({
      where: { id: Number(id) },
      data: {
        ...data,
        ...(numberHouse !== undefined && { numberHouse: Number(numberHouse) }),
      },
    });
  }

  async deleteOne(id: number): Promise<string> {
    try {
      await this.prisma.address.delete({
        where: { id: Number(id) },
      });
    } catch (error) {
      rethrowDeleteError(error);
    }
    return "Deletado com sucesso!";
  }
}
