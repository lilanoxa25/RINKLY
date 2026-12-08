import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import fs from "node:fs";
import path from "node:path";
import { env } from "./config/env";
import routes from "./routes";
import { apiLimiter } from "./middleware/rate-limit";
import { originGuard } from "./middleware/origin-guard";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { isTrustedOrigin } from "./lib/origin";

export function createApp() {
  const app = express();

  app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'self'"],
        },
      },
    }),
  );

  // CORS с поддержкой same-origin: на Render фронтенд и API живут
  // на одном домене, поэтому отдельный FRONTEND_URL не обязателен.
  app.use((req, res, next) => {
    const origin = req.get("origin");
    if (!origin) return next();

    if (!isTrustedOrigin(req, origin)) {
      return res.status(403).json({
        error: { code: "FORBIDDEN", message: "Origin не разрешён" },
      });
    }

    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Requested-With");

    if (req.method === "OPTIONS") return res.status(204).end();
    next();
  });

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());
  app.use(originGuard);

  if (!env.isTest) {
    app.use(morgan(env.isProduction ? "combined" : "dev"));
  }

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "rinkly-api", time: new Date().toISOString() });
  });

  app.use("/api", apiLimiter, routes);

  // В едином контейнере (Render) Express отдаёт и собранный фронтенд.
  const publicDir = path.resolve(__dirname, "../public");
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, { index: false, maxAge: "1h" }));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(path.join(publicDir, "index.html"));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
