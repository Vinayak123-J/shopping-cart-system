import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { ZodError } from "zod";
export function fail(status, message) {
  throw Object.assign(new Error(message), { status, public: true });
}
export const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
export function issue(res, u) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    fail(500, "Session configuration missing");
  res.cookie(
    "session",
    jwt.sign({ sub: String(u._id), v: u.version }, process.env.JWT_SECRET, {
      expiresIn: "8h",
    }),
    { ...cookie, maxAge: 28800000 },
  );
}
export async function auth(req, res, next) {
  let token;
  try {
    token = jwt.verify(req.cookies.session, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    fail(401, "Please sign in");
  }
  req.user = await User.findOne({ _id: token.sub, version: token.v });
  if (!req.user) fail(401, "Please sign in");
  next();
}
export function admin(req, res, next) {
  if (req.user.role !== "admin") fail(403, "Admin access required");
  next();
}
export function errors(err, req, res, next) {
  if (err instanceof ZodError)
    return res
      .status(400)
      .json({
        error:
          (err.issues[0].path.join(".") || "Input") +
          " — " +
          err.issues[0].message,
      });
  if (err.code === 11000)
    return res
      .status(409)
      .json({ error: "Already registered or conflicting update" });
  if (err.name === "VersionError")
    return res
      .status(409)
      .json({ error: "Data changed. Refresh and try again." });
  if (err.type === "entity.parse.failed" || err.type === "entity.too.large")
    return res.status(400).json({ error: "Invalid request body" });
  res
    .status(err.public ? err.status : 500)
    .json({ error: err.public ? err.message : "Unable to complete request" });
}
