import { Router } from "express";
import { adaptRoute } from "../adapters/express-route-adapter";
import { makeSignupController } from "../factories/signup";
import { makeLoginController } from "../factories/login-factory";
import { makeRefreshTokenController } from "../factories/refresh-token-factory";
import { makeLogoutController } from "../factories/logout-factory";
import { ADMIN_ROLES } from "../config/roles";
import { loginRateLimit, refreshRateLimit } from "../middlewares";
import { auth } from "../middlewares/auth";

export default (router: Router): void => {
  router.post(
    "/signup",
    loginRateLimit,
    auth(ADMIN_ROLES),
    adaptRoute(makeSignupController()),
  );
  router.post(
    "/login",
    loginRateLimit,
    adaptRoute(makeLoginController()),
  );
  router.post(
    "/refresh-token",
    refreshRateLimit,
    adaptRoute(makeRefreshTokenController()),
  );
  router.post("/logout", auth(), adaptRoute(makeLogoutController()));
};
