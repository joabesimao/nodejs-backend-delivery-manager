import { PrismaClient } from "@prisma/client";
import { AddDeliverymanRepository } from "../../../../data/protocols/db/deliveryman/add-deliveryman";
import { DeleteDeliverymanRepository } from "../../../../data/protocols/db/deliveryman/delete-deliveryman";
import { LoadDeliverymanRepository } from "../../../../data/protocols/db/deliveryman/load-deliveryman";
import { UpdateDeliverymanRepository } from "../../../../data/protocols/db/deliveryman/update-deliveryman";
import { Deliveryman } from "../../../../domain/models/deliveryman/deliveryman-model";
import { AddDeliverymanModel } from "../../../../domain/usecases/deliveryman/add-deliveryman";
import { onlyDigits } from "../helpers/only-digits";
import { CpfInUseError, DeliverymanAccountInUseError, QualificationInUseError } from "../../../../domain/errors";
import { rethrowUniqueError } from "../helpers/prisma-errors";
import { ExistsDeliverymanByCpfRepository } from "../../../../data/protocols/db/deliveryman/exists-deliveryman-by-cpf";
import { FindDeliverymanByAccountIdRepository } from "../../../../data/protocols/db/deliveryman/find-deliveryman-by-account-id";
import { ExistsDeliverymanByQualificationRepository } from "../../../../data/protocols/db/deliveryman/exists-deliveryman-by-qualification";
import { UnlinkDeliverymanAccountRepository } from "../../../../data/protocols/db/deliveryman/unlink-deliveryman-account";

const normalizeCpf = (cpf?: string | null): string | null =>
  (cpf && onlyDigits(cpf)) || null;

export class DeliverymanMysqlRepository
  implements LoadDeliverymanRepository, AddDeliverymanRepository, UpdateDeliverymanRepository, DeleteDeliverymanRepository, ExistsDeliverymanByCpfRepository, ExistsDeliverymanByQualificationRepository, FindDeliverymanByAccountIdRepository, UnlinkDeliverymanAccountRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async existsByCpf(cpf: string): Promise<boolean> {
    const deliveryman = await this.prisma.deliveryman.findFirst({
      where: { cpf: onlyDigits(cpf) },
    });
    return !!deliveryman;
  }

  async existsByNumberQualification(numberQualification: string): Promise<boolean> {
    const deliveryman = await this.prisma.deliveryman.findFirst({
      where: { numberQualification },
    });
    return !!deliveryman;
  }

  async findByAccountId(accountId: number): Promise<{ id: number } | null> {
    return await this.prisma.deliveryman.findUnique({
      where: { accountId },
      select: { id: true },
    });
  }

  async unlinkAccount(accountId: number): Promise<void> {
    await this.prisma.deliveryman.updateMany({
      where: { accountId },
      data: { accountId: null },
    });
  }

  async loadAll(): Promise<Deliveryman[]> {
    return await this.prisma.deliveryman.findMany({
      orderBy: [{ name: "asc" }, { lastName: "asc" }],
    });
  }

  async loadOne(id: number): Promise<Deliveryman> {
    return await this.prisma.deliveryman.findUnique({
      where: { id: Number(id) },
    });
  }

  async add(deliveryman: AddDeliverymanModel): Promise<Deliveryman> {
    try {
      return await this.prisma.deliveryman.create({
        data: {
          name: deliveryman.name,
          lastName: deliveryman.lastName,
          numberQualification: deliveryman.numberQualification,
          phone: deliveryman.phone,
          cpf: normalizeCpf(deliveryman.cpf),
          accountId: deliveryman.accountId ?? null,
        },
      });
    } catch (error) {
      rethrowUniqueError(error, {
        cpf: () => new CpfInUseError(),
        numberQualification: () => new QualificationInUseError(),
        accountId: () => new DeliverymanAccountInUseError(),
      });
    }
  }

  async update(id: number, data: Partial<Deliveryman>): Promise<Deliveryman> {
    try {
      return await this.prisma.deliveryman.update({
        where: { id: Number(id) },
        data: {
          ...(data.name && { name: data.name }),
          ...(data.lastName && { lastName: data.lastName }),
          ...(data.phone && { phone: data.phone }),
          ...(data.numberQualification && { numberQualification: data.numberQualification }),
          ...(data.cpf !== undefined && { cpf: normalizeCpf(data.cpf) }),
          ...(data.accountId !== undefined && { accountId: data.accountId }),
        },
      });
    } catch (error) {
      rethrowUniqueError(error, {
        cpf: () => new CpfInUseError(),
        numberQualification: () => new QualificationInUseError(),
        accountId: () => new DeliverymanAccountInUseError(),
      });
    }
  }

  async deleteOne(id: number): Promise<string> {
    await this.prisma.deliveryman.delete({
      where: { id: Number(id) },
    });
    return "Deletado com sucesso!";
  }
}
