import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { auth, admin } from "../middleware/security.js";
import * as a from "../controllers/account.js";
import * as s from "../controllers/shop.js";
export const api = Router();
const limit = (n) =>
  rateLimit({
    windowMs: 900000,
    limit: n,
    skipSuccessfulRequests: true,
    message: { error: "Too many attempts. Try again in 15 minutes." },
  });
api.post("/register", limit(15), a.register);
api.post("/login", limit(8), a.login);
api.get("/products", s.list);
api.get("/products/:id", s.products);
api.use(auth);
api.post("/logout", a.logout);
api.route("/me").get(a.me).patch(a.me);
api.put("/password", a.change);
api.post("/addresses", a.addresses);
api.route("/addresses/:id").put(a.addresses).delete(a.addresses);
api.get("/cart", s.cart);
api.route("/cart/:id").post(s.cart).put(s.cart).delete(s.cart);
api.route("/orders").get(s.orders).post(s.checkout);
api.use(admin);
api.post("/products", s.products);
api.route("/products/:id").put(s.products).delete(s.products);
api.get("/admin/orders", s.orders);
api.patch("/admin/orders/:id", s.status);
