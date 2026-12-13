import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app.js";
try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw Error("Invalid configuration");
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw Error("Invalid configuration");
  await mongoose.connection.db.admin().ping();
  app.listen(
    process.env.PORT || 4000,
    process.env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1",
    () => console.log("Database connected and API ready"),
  );
} catch {
  console.error("Startup failed. Check environment settings and Atlas access.");
  process.exit(1);
}
