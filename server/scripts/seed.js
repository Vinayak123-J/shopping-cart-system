import "dotenv/config";
import m from "mongoose";
import catalog from "./catalog.json" with { type: "json" };
import { Product } from "../src/models/index.js";
try {
  await m.connect(process.env.MONGODB_URI);
  const r = await Product.bulkWrite(
    catalog.map((item, rank) => ({
      updateOne: {
        filter: { rank },
        update: { $setOnInsert: { ...item, rank } },
        upsert: true,
      },
    })),
  );
  console.log("Added", r.upsertedCount, "sample products");
} catch {
  console.error("Seed failed");
  process.exitCode = 1;
} finally {
  await m.disconnect();
}
