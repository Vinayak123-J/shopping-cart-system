import "dotenv/config";
import m from "mongoose";
import bcrypt from "bcrypt";
import { registration } from "../src/controllers/account.js";
import { User } from "../src/models/index.js";
try {
  const { email, password } = registration.parse({
    name: "Admin",
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  await m.connect(process.env.MONGODB_URI);
  if (await User.exists({ role: "admin" })) throw Error();
  await User.create({
    name: "Admin",
    role: "admin",
    email,
    hash: await bcrypt.hash(password, 12),
  });
  console.log("Admin created");
} catch {
  console.error(
    "No admin created. Check credentials, database and existing accounts.",
  );
  process.exitCode = 1;
} finally {
  await m.disconnect();
}
