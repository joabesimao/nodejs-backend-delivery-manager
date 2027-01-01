import { Response, Router } from "express";
import { openApiDocument } from "./openapi";

const CDN = "https://cdn.jsdelivr.net";
const SWAGGER_UI = `${CDN}/npm/swagger-ui-dist@5.33.0`;
const CSS_INTEGRITY =
  "sha384-Ov4/wv3j2bmct8cDc5X4ngJZohVPzEmc6uDPH8WeljUxO5vtoykvMEfbu9Vh6RaW";
const JS_INTEGRITY =
  "sha384-YDALVcy8kj8yltLBVi1vBiBAUqdxvus673gM8XKwiy6aDUJFXivF/KCufekjYbVf";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' ${CDN}`,
  `style-src 'self' 'unsafe-inline' ${CDN}`,
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "script-src-attr 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
].join(";");

const PAGE = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FastOne API</title>
<link rel="stylesheet" href="${SWAGGER_UI}/swagger-ui.css" integrity="${CSS_INTEGRITY}" crossorigin="anonymous">
</head>
<body>
<div id="swagger-ui"></div>
<script src="${SWAGGER_UI}/swagger-ui-bundle.js" integrity="${JS_INTEGRITY}" crossorigin="anonymous"></script>
<script src="/api/docs/init.js"></script>
</body>
</html>`;

const INIT_SCRIPT = `window.SwaggerUIBundle({
  url: "/api/docs/openapi.json",
  dom_id: "#swagger-ui",
  deepLinking: true,
  docExpansion: "list",
  validatorUrl: null
});`;

const sendPage = (res: Response): void => {
  res.set("content-security-policy", CONTENT_SECURITY_POLICY);
  res.type("html").send(PAGE);
};

export const docsRouter = Router();

docsRouter.get("/", (_req, res) => sendPage(res));
docsRouter.get("/init.js", (_req, res) => {
  res.type("application/javascript").send(INIT_SCRIPT);
});
docsRouter.get("/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});
