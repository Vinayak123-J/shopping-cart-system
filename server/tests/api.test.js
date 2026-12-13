import "dotenv/config";
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import request from "supertest";
import m from "mongoose";
process.env.NODE_ENV = "test";
const run = (process.env.TEST_RUN = crypto.randomBytes(8).toString("hex"));
process.env.JWT_SECRET = crypto.randomBytes(40).toString("hex");
const { app } = await import("../src/app.js");
const { User, Cart, Order, Product } = await import("../src/models/index.js");
const models = [User, Cart, Order, Product];
before(async () => {
  await m.connect(process.env.MONGODB_URI);
  await Promise.all(models.map((x) => x.init()));
});
after(async () => {
  try {
    for (const x of models)
      if (x.collection.name.startsWith("test_" + run + "_"))
        await x.collection.drop();
  } finally {
    await m.disconnect();
  }
});
const [a, b, admin, guest] = Array.from({ length: 4 }, () =>
  request.agent(app),
);
const password = "A1" + crypto.randomBytes(16).toString("hex");
const data = { name: "Sample", email: "a@example.org", password };
let addr, p, o;
const product = {
  name: "Test Speaker",
  category: "Tech",
  price: 12500,
  description: "A speaker",
  image: "https://example.org/img",
  stock: 4,
};
test("authentication, validation, cookie, duplicate and role injection", async () => {
  await guest.get("/api/me").expect(401);
  await guest
    .post("/api/register")
    .send({ ...data, email: "bad" })
    .expect(400);
  await guest
    .post("/api/register")
    .send({ ...data, password: "short" })
    .expect(400);
  await guest
    .post("/api/register")
    .send({ ...data, role: "admin" })
    .expect(400);
  const r = await a.post("/api/register").send(data).expect(201);
  assert.match(r.headers["set-cookie"][0], /HttpOnly/);
  assert(!r.body.hash);
  await b
    .post("/api/register")
    .send({ ...data, email: "A@example.org" })
    .expect(409);
  await b
    .post("/api/register")
    .send({ ...data, email: "b@example.org" })
    .expect(201);
  await admin
    .post("/api/register")
    .send({ ...data, email: "admin@example.org" })
    .expect(201);
  await User.updateOne({ email: "admin@example.org" }, { role: "admin" });
  await guest
    .post("/api/login")
    .send({ ...data, name: undefined, password: password + "1" })
    .expect(401);
});
test("profile, password, addresses and ownership", async () => {
  await a
    .patch("/api/me")
    .send({ email: data.email, name: "Edited" })
    .expect(200);
  assert.equal((await a.get("/api/me")).body.name, "Edited");
  await a
    .put("/api/password")
    .send({ current: password + "1", password })
    .expect(403);
  await a
    .put("/api/password")
    .send({ current: password, password: password + "2" })
    .expect(204);
  const ad = {
    street: "1 Park Road",
    city: "Pune",
    state: "MH",
    pin: "411001",
  };
  addr = (await a.post("/api/addresses").send(ad).expect(200)).body.addresses[0]
    ._id;
  await b
    .put("/api/addresses/" + addr)
    .send(ad)
    .expect(404);
  await a
    .put("/api/addresses/" + addr)
    .send({ ...ad, street: "New Road" })
    .expect(200);
});
test("product permissions, combined search, pagination and price sort", async () => {
  await a.post("/api/products").send(product).expect(403);
  p = (await admin.post("/api/products").send(product).expect(201)).body._id;
  await Product.insertMany(
    Array.from({ length: 13 }, (_, i) => ({ ...product, price: i + 1 })).concat(
      { ...product, category: "Style" },
    ),
  );
  const r = await guest
    .get("/api/products?q=speak&cat=Tech&sort=desc&page=2")
    .expect(200);
  assert.equal(r.body.total, 14);
  assert.deepEqual(
    r.body.items.map((x) => x.price),
    [2, 1],
  );
  await guest.get("/api/products/" + p).expect(200);
  await a
    .delete("/api/products/" + p)
    .send({})
    .expect(403);
});
test("isolated persistent carts and database totals", async () => {
  for (const quantity of [0, -1, 1.2, 5])
    await a
      .post("/api/cart/" + p)
      .send({ quantity })
      .expect(quantity === 5 ? 409 : 400);
  await a
    .post("/api/cart/" + p)
    .send({ quantity: 1, price: 1 })
    .expect(400);
  await a
    .post("/api/cart/" + p)
    .send({ quantity: 1 })
    .expect(200);
  await a
    .put("/api/cart/" + p)
    .send({ quantity: 2 })
    .expect(200);
  await b
    .post("/api/cart/" + p)
    .send({ quantity: 3 })
    .expect(200);
  assert.equal((await b.get("/api/cart")).body.count, 3);
  await b
    .delete("/api/cart/" + p)
    .send({})
    .expect(200);
  await a.post("/api/logout").send({}).expect(204);
  await a.get("/api/cart").expect(401);
  await a
    .post("/api/login")
    .send({ email: data.email, password: password + "2" })
    .expect(200);
  assert.equal((await a.get("/api/cart")).body.total, 25000);
  assert.equal((await b.get("/api/cart")).body.total, 0);
});
test("rollback, duplicate checkout, snapshot and order privacy", async () => {
  const x = await Product.create(product);
  await a
    .post("/api/cart/" + x.id)
    .send({ quantity: 1 })
    .expect(200);
  const body = {
    name: "Buyer",
    phone: "9876543210",
    addressId: addr,
    items: [
      { product: p, quantity: 2, price: 12500 },
      { product: x.id, quantity: 1, price: 12500 },
    ],
  };
  await b.post("/api/orders").send(body).expect(404);
  await Product.updateOne({ _id: x._id }, { stock: 0 });
  await a.post("/api/orders").send(body).expect(409);
  assert.equal((await Product.findById(p)).stock, 4);
  await Product.updateOne({ _id: x._id }, { stock: 2 });
  const responses = await Promise.all(
    [1, 2].map(() => a.post("/api/orders").send(body)),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  o = responses.find((r) => r.status === 201).body._id;
  assert.equal((await Product.findById(p)).stock, 2);
  assert.equal((await a.get("/api/cart")).body.count, 0);
  await a
    .delete("/api/addresses/" + addr)
    .send({})
    .expect(200);
  await admin
    .put("/api/products/" + p)
    .send({ ...product, price: 300, stock: 2 })
    .expect(200);
  await admin
    .delete("/api/products/" + p)
    .send({})
    .expect(200);
  const order = (await a.get("/api/orders")).body[0];
  assert.equal(order.total, 37500);
  assert.equal(order.address.street, "New Road");
  assert.equal((await b.get("/api/orders")).body.length, 0);
});
test("admin transitions, restocking and rate limit", async () => {
  const url = "/api/admin/orders/" + o;
  await b.get("/api/admin/orders").expect(403);
  await a.patch(url).send({ status: "Confirmed" }).expect(403);
  await admin.patch(url).send({ status: "Delivered" }).expect(409);
  for (const status of ["Confirmed", "Shipped", "Delivered"])
    await admin.patch(url).send({ status }).expect(200);
  const other = await Order.create({ items: [{ product: p, quantity: 1 }] });
  await admin
    .patch("/api/admin/orders/" + other.id)
    .send({ status: "Cancelled" })
    .expect(200);
  assert.equal((await Product.findById(p)).stock, 3);
  for (let i = 0; i < 9; i++)
    await guest.post("/api/login").send({ email: "bad" });
  await guest.post("/api/login").send({}).expect(429);
});
