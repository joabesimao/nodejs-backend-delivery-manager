import express from "express";
import setupMiddleware from "./middlewares";
import setupRoutes from "./routes";
import { docsRouter } from "../docs/docs-router";
import { errorHandler } from "../middlewares";
import { env } from "../../../config/Env";

const app = express();
if (env.VERCEL) app.set("trust proxy", 1);
setupMiddleware(app);
app.use("/api/docs", docsRouter);
setupRoutes(app);
app.use(errorHandler);

export default app;
