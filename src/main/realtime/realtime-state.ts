import type { Server as SocketIOServer } from "socket.io";

interface DeliveryRealtimePayload {
  eventType: "created" | "updated" | "deleted";
  unitStoreId: number | null;
  rootStoreId: number | null;
  orderId: number;
}

let io: SocketIOServer | null = null;

export const setRealtimeServer = (server: SocketIOServer): void => {
  io = server;
};

export const networkRoomFor = (rootStoreId: number | null): string =>
  rootStoreId ? `network:${rootStoreId}` : "network:global";

export const emitDeliveryRealtime = (
  payload: DeliveryRealtimePayload,
): void => {
  if (!io) {
    return;
  }

  io.to(networkRoomFor(payload.rootStoreId)).emit("delivery:changed", {
    eventType: payload.eventType,
    unitStoreId: payload.unitStoreId,
    orderId: payload.orderId,
    occurredAt: new Date().toISOString(),
  });
};

export const emitChatRealtime = (
  event: "chat:message" | "chat:message-deleted",
  rootStoreId: number | null,
  payload: unknown,
): void => {
  if (!io) {
    return;
  }

  io.to(networkRoomFor(rootStoreId)).emit(event, payload);
};

export const accountRoomFor = (accountId: number): string =>
  `account:${accountId}`;

export const emitToAccount = (
  accountId: number,
  event: string,
  payload: unknown,
): void => {
  if (!io) {
    return;
  }

  io.to(accountRoomFor(accountId)).emit(event, payload);
};
