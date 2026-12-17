import {
  AccessDeniedError,
  AccountInUseError,
  BarcodeInUseError,
  ChatAccountNotFoundError,
  ChatMessageNotFoundError,
  ChatPermissionDeniedError,
  CityNameInUseError,
  CpfInUseError,
  DeliverymanAccountInUseError,
  DeliverymanAccountNotFoundError,
  EmailInUseError,
  InsufficientStockError,
  InvalidChatMessageError,
  InvalidDeliverymanAccountRoleError,
  InvalidKmError,
  InvalidOrderItemsError,
  LastAdminError,
  NotFoundError,
  OrderCanceledError,
  OrderFieldChangeDeniedError,
  OrderStatusTransitionError,
  PlateInUseError,
  QualificationInUseError,
  ResourceInUseError,
  SelfActionError,
  VehicleInUseError,
} from "../../../domain/errors";
import { HttpResponse } from "../../protocols/http";
import { badRequest, conflict, forbidden, noExists, notFound } from "./http-helper";

type ErrorClass = new (...args: any[]) => Error;

const domainErrorMappings: Array<[ErrorClass[], (error: Error) => HttpResponse]> = [
  [
    [
      AccessDeniedError,
      EmailInUseError,
      LastAdminError,
      SelfActionError,
      OrderFieldChangeDeniedError,
      ChatPermissionDeniedError,
    ],
    forbidden,
  ],
  [
    [
      AccountInUseError,
      CityNameInUseError,
      CpfInUseError,
      DeliverymanAccountInUseError,
      InsufficientStockError,
      OrderCanceledError,
      PlateInUseError,
      QualificationInUseError,
      OrderStatusTransitionError,
      ResourceInUseError,
      VehicleInUseError,
    ],
    conflict,
  ],
  [
    [InvalidKmError, InvalidOrderItemsError, BarcodeInUseError, InvalidChatMessageError, InvalidDeliverymanAccountRoleError],
    badRequest,
  ],
  [
    [ChatAccountNotFoundError, ChatMessageNotFoundError, DeliverymanAccountNotFoundError],
    notFound,
  ],
  [[NotFoundError], () => noExists()],
];

export const mapDomainError = (error: unknown): HttpResponse | null => {
  if (!(error instanceof Error)) {
    return null;
  }
  const mapping = domainErrorMappings.find(([classes]) =>
    classes.some((errorClass) => error instanceof errorClass),
  );
  return mapping ? mapping[1](error) : null;
};
