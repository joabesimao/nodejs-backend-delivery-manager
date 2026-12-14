import { OrderStatus, PrismaClient } from "@prisma/client";
import {
  DashboardOrderLocation,
  DashboardOrderTimeline,
  DashboardOverviewData,
  LoadDashboardOrderLocationsRepository,
  LoadDashboardOrderTimelineRepository,
  LoadDashboardOverviewRepository,
} from "../../../../data/protocols/db/dashboard/dashboard-repository";
import { DateRange } from "../../../../domain/models/dashboard/dashboard";
import { getAccountScope, orderScopeWhere } from "../helpers/store-scope";

const toDateWhere = (range?: DateRange) =>
  range ? { data: { gte: range.startDate, lt: range.endDate } } : undefined;

export class DashboardMysqlRepository
  implements
    LoadDashboardOverviewRepository,
    LoadDashboardOrderTimelineRepository,
    LoadDashboardOrderLocationsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private async ordersWhere(range?: DateRange, actorAccountId?: number) {
    const scope = actorAccountId ? await getAccountScope(this.prisma, actorAccountId) : null;
    const where = { ...toDateWhere(range), ...orderScopeWhere(scope) };
    return Object.keys(where).length > 0 ? where : undefined;
  }

  async loadOverview(range?: DateRange, actorAccountId?: number): Promise<DashboardOverviewData> {
    const ordersWhere = await this.ordersWhere(range, actorAccountId);
    const [clients, deliverymen, cities, neighborhoods, activeDeliveries, revenue, latestOrders] =
      await Promise.all([
        this.prisma.client.count(),
        this.prisma.deliveryman.count(),
        this.prisma.city.count(),
        this.prisma.neighborhood.count(),
        this.prisma.orderDelivery.count({
          where: {
            ...ordersWhere,
            status: {
              in: [OrderStatus.actived, OrderStatus.delivered],
            },
          },
        }),
        this.prisma.orderDelivery.aggregate({
          where: {
            ...ordersWhere,
            status: OrderStatus.finished,
          },
          _sum: {
            amount: true,
          },
        }),
        this.prisma.orderDelivery.findMany({
          where: ordersWhere,
          include: {
            Register: {
              include: {
                client: true,
              },
            },
            deliveryman: true,
          },
          orderBy: {
            data: "desc",
          },
          take: 5,
        }),
      ]);

    return {
      clients,
      deliverymen,
      cities,
      neighborhoods,
      activeDeliveries,
      finishedRevenue: revenue._sum.amount ?? 0,
      latestOrders: latestOrders.map((order) => ({
        id: order.id,
        status: order.status,
        amount: order.amount,
        clientName: order.Register.client.name,
        deliveryman: order.deliveryman,
      })),
    };
  }

  async loadFinishedRevenue(range: DateRange, actorAccountId?: number): Promise<number> {
    const revenue = await this.prisma.orderDelivery.aggregate({
      where: { ...(await this.ordersWhere(range, actorAccountId)), status: OrderStatus.finished },
      _sum: { amount: true },
    });
    return revenue._sum.amount ?? 0;
  }

  async loadOrderTimeline(
    range: DateRange,
    actorAccountId?: number,
  ): Promise<DashboardOrderTimeline[]> {
    return await this.prisma.orderDelivery.findMany({
      where: await this.ordersWhere(range, actorAccountId),
      select: { data: true, finishedAt: true, status: true },
    });
  }

  async loadOrderLocations(
    range?: DateRange,
    actorAccountId?: number,
  ): Promise<DashboardOrderLocation[]> {
    const orders = await this.prisma.orderDelivery.findMany({
      where: await this.ordersWhere(range, actorAccountId),
      include: {
        Register: {
          include: {
            address: true,
          },
        },
      },
    });
    return orders.map((order) => ({
      status: order.status,
      amount: order.amount,
      neighborhood: order.Register?.address?.neighborhood ?? null,
      city: order.Register?.address?.city ?? null,
    }));
  }
}
