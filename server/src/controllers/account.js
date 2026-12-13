import { z } from "zod";
import bcrypt from "bcrypt";
import { User } from "../models/index.js";
import { fail, issue, cookie } from "../middleware/security.js";
export const str = (max = 100) => z.string().trim().min(1).max(max);
export const id = z.string().regex(/^[a-f0-9]{24}$/i);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z
  .string()
  .min(10)
  .regex(/[A-Za-z]/, "Include a letter")
  .regex(/[0-9]/, "Include a digit")
  .refine((v) => Buffer.byteLength(v) <= 72, "Use up to 72 bytes");
const profile = z.strictObject({ email, name: str() });
export const registration = profile.extend({ password });
const view = ({ _id, name, email, role, addresses }) => ({
  _id,
  name,
  email,
  role,
  addresses,
});
export async function register({ body }, res) {
  const { password, ...data } = registration.parse(body);
  const user = await User.create({
    ...data,
    hash: await bcrypt.hash(password, 12),
  });
  issue(res, user);
  res.status(201).json(view(user));
}
export async function login({ body }, res) {
  const data = z.strictObject({ email, password }).parse(body);
  const user = await User.findOne({ email: data.email }).select("+hash");
  if (!user || !(await bcrypt.compare(data.password, user.hash)))
    fail(401, "Incorrect email or password");
  issue(res, user);
  res.json(view(user));
}
export async function logout({ user }, res) {
  await User.updateOne({ _id: user._id }, { $inc: { version: 1 } });
  res.clearCookie("session", cookie).sendStatus(204);
}
export async function me({ user, body, method }, res) {
  if (method === "PATCH") {
    Object.assign(user, profile.parse(body));
    await user.save();
  }
  res.json(view(user));
}
export async function change({ user, body }, res) {
  const data = z.strictObject({ current: password, password }).parse(body);
  const old = await User.findById(user._id).select("+hash");
  if (!(await bcrypt.compare(data.current, old.hash)))
    fail(403, "Incorrect current password");
  old.hash = await bcrypt.hash(data.password, 12);
  old.version++;
  await old.save();
  issue(res, old);
  res.sendStatus(204);
}
const address = z.strictObject({
  street: str(200),
  city: str(),
  state: str(),
  pin: z.string().regex(/^[1-9]\d{5}$/),
});
export async function addresses({ user, body, method, params }, res) {
  if (method === "POST") {
    if (user.addresses.length >= 20) fail(400, "Address limit reached");
    user.addresses.push(address.parse(body));
  } else {
    const item = user.addresses.id(id.parse(params.id));
    if (!item) fail(404, "Address missing");
    if (method === "DELETE") item.deleteOne();
    else item.set(address.parse(body));
  }
  await user.save();
  res.json(view(user));
}
