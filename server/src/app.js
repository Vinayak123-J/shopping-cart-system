import { fileURLToPath } from "node:url";
import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
export const app = express();
if (process.env.RENDER === "true") app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "https:", "data:"],
        "upgrade-insecure-requests":
          process.env.NODE_ENV === "production" ? [] : null,
      },
    },
  }),
);
app.get("/api/ready", (req, res) =>
  res
    .status(mongoose.connection.readyState === 1 ? 200 : 503)
    .json({ ready: mongoose.connection.readyState === 1 }),
);
app.get("/api/health", (req, res) =>
  res.json({
    status: "ok",
    database:
      mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  }),
);
import cookies from "cookie-parser";
import { api } from "./routes/api.js";
import { errors } from "./middleware/security.js";
app.use(
  "/api",
  cookies(),
  express.json({ limit: "48kb" }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (!req.is("application/json") ||
        req.get("sec-fetch-site") === "cross-site")
    )
      return res.status(403).json({ error: "Same-site JSON required" });
    next();
  },
  api,
);
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Route not found" }),
);
if (
  process.env.NODE_ENV === "production" ||
  process.env.SERVE_CLIENT === "true"
) {
  const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
  app.use(express.static(dist, { index: false }));
  app.get("/{*path}", (req, res, next) => {
    if (!req.accepts("html")) return next();
    res.set("Cache-Control", "no-cache").sendFile("index.html", { root: dist });
  });
}
app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use(errors);
