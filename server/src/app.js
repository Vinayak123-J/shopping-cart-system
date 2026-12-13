import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
export const app = express();
app.use(helmet());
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
app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use(errors);
