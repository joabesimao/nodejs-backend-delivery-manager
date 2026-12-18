import { Router } from "express";
import { CATALOG_READ_ROLES, OPERATOR_WRITE_ROLES } from "../config/roles";
import { adaptRoute } from "../adapters/express-route-adapter";
import { makeLoadClientController } from "../factories/load-client-mysql";
import { makeLoadOneClientController } from "../factories/load-one-client-mysql";
import { makeDeleteClientController } from "../factories/delete-client-mysql";
import { makeUpdateClientController } from "../factories/update-client";
import { auth } from "../middlewares/auth";

export default (router: Router): void => {
  router.get(
    "/client",
    auth(CATALOG_READ_ROLES),
    adaptRoute(makeLoadClientController()),
  );
  router.get(
    "/client/:id",
    auth(CATALOG_READ_ROLES),
    adaptRoute(makeLoadOneClientController()),
  );
  router.put(
    "/client/:id",
    auth(OPERATOR_WRITE_ROLES),
    adaptRoute(makeUpdateClientController()),
  );
  router.delete(
    "/client/:id",
    auth(["admin"]),
    adaptRoute(makeDeleteClientController()),
  );
};
