import { Router } from "express";
import { adaptRoute } from "../adapters/express-route-adapter";
import { makeDeleteAccountController } from "../factories/delete-account";
import { makeLoadAccountsController } from "../factories/load-accounts";
import { makeUpdateAccountController } from "../factories/update-account";
import { makeAddStaffAccountController } from "../factories/add-staff-account";
import { auth } from "../middlewares/auth";

export default (router: Router): void => {
  router.post(
    "/account/staff",
    auth(["admin"]),
    adaptRoute(makeAddStaffAccountController()),
  );
  router.get(
    "/account",
    auth(["admin"]),
    adaptRoute(makeLoadAccountsController()),
  );
  router.put(
    "/account/:id",
    auth(["admin"]),
    adaptRoute(makeUpdateAccountController()),
  );
  router.delete(
    "/account/:id",
    auth(["admin"]),
    adaptRoute(makeDeleteAccountController()),
  );
};
