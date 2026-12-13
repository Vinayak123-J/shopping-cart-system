import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app.js";
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  await mongoose.connection.db.admin().ping();
  app.listen(process.env.PORT || 4000, "127.0.0.1", () =>
    console.log("Database connected and API ready"),
  );
} catch {
  console.error(
    "Database connection failed. Check server/.env and Atlas access.",
  );
  process.exit(1);
}
