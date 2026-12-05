import { Router } from "express";
import { adaptRoute } from "../adapters/express-route-adapter";
import { CATALOG_READ_ROLES } from "../config/roles";
import { makeGlobalSearchController } from "../factories/dashboard";
import { auth } from "../middlewares/auth";

export default (router: Router): void => {
  router.get(
    "/search",
    auth(CATALOG_READ_ROLES),
    adaptRoute(makeGlobalSearchController()),
  );
};
