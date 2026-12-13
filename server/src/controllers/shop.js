import { z } from "zod";
import m from "mongoose";
import { Product, Cart, Order } from "../models/index.js";
import { str, id } from "./account.js";
import { fail } from "../middleware/security.js";
const category = z.enum(["Tech", "Style", "Home", "Kitchen", "Sport"]);
const product = z.strictObject({
  name: str(140),
  description: str(1200),
  category,
  image: z.url({ protocol: /^https$/ }).max(1000),
  price: z.int().positive().max(100000000),
  stock: z.int().min(0).max(10000),
});
export async function list(req, res) {
  const { q, cat, sort, page } = z
    .strictObject({
      q: z.string().trim().max(80).optional(),
      cat: category.optional(),
      sort: z.enum(["asc", "desc", "featured"]).default("featured"),
      page: z.coerce.number().int().positive().max(10000).default(1),
    })
    .parse(req.query);
  const filter = { deleted: false };
  if (cat) filter.category = cat;
  if (q) filter.name = { $regex: RegExp.escape(q), $options: "i" };
  const order =
    sort === "featured"
      ? { rank: 1, _id: -1 }
      : { price: sort === "asc" ? 1 : -1, _id: 1 };
  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort(order)
      .skip((page - 1) * 12)
      .limit(12),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, pages: Math.ceil(total / 12) });
}
export async function products({ body, method, params }, res) {
  if (method === "POST")
    return res.status(201).json(await Product.create(product.parse(body)));
  const filter = { _id: id.parse(params.id), deleted: false };
  const item =
    method === "GET"
      ? await Product.findOne(filter)
      : await Product.findOneAndUpdate(
          filter,
          method === "DELETE" ? { deleted: true } : product.parse(body),
          { returnDocument: "after" },
        );
  if (!item) fail(404, "Product unavailable");
  res.json(item);
}
async function summary(cart, session = null) {
  const rows = await Product.find({
    _id: { $in: cart.items.map((i) => i.product) },
  }).session(session);
  const items = cart.items.map(({ product, quantity }) => {
    const p = rows.find((x) => x._id.equals(product));
    return {
      product,
      quantity,
      name: p?.name || "Unavailable",
      stock: p && !p.deleted ? p.stock : 0,
      image: p?.image,
      price: p?.price || 0,
    };
  });
  return {
    items,
    count: items.reduce((n, i) => n + i.quantity, 0),
    total: items.reduce((n, i) => n + i.quantity * i.price, 0),
  };
}
export async function cart({ user, method, params, body }, res) {
  const doc = await Cart.findOneAndUpdate(
    { user: user._id },
    { $setOnInsert: { items: [] } },
    { upsert: true, returnDocument: "after" },
  );
  if (method !== "GET") {
    const key = id.parse(params.id),
      line = doc.items.find((i) => i.product.equals(key));
    if (method === "DELETE")
      doc.items = doc.items.filter((i) => !i.product.equals(key));
    else {
      const { quantity } = z
        .strictObject({ quantity: z.int().min(1).max(10000) })
        .parse(body);
      const n = quantity + (method === "POST" ? line?.quantity || 0 : 0);
      if (
        !(await Product.exists({
          _id: key,
          deleted: false,
          stock: { $gte: n },
        }))
      )
        fail(409, "Not enough stock");
      if (line) line.quantity = n;
      else {
        if (doc.items.length >= 100) fail(400, "Cart is full");
        doc.items.push({ product: key, quantity: n });
      }
    }
    await doc.save();
  }
  res.json(await summary(doc));
}
const review = z.strictObject({
  name: str(),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  addressId: id,
  items: z
    .array(
      z.strictObject({
        product: id,
        quantity: z.int().positive(),
        price: z.int().positive(),
      }),
    )
    .min(1)
    .max(100),
});
export async function checkout({ user, body }, res) {
  const data = review.parse(body),
    address = user.addresses.id(data.addressId);
  if (!address) fail(404, "Select a saved address");
  const result = await m.connection.transaction(async (session) => {
    const doc = await Cart.findOne({ user: user._id }).session(session);
    if (!doc?.items.length) fail(409, "Cart is empty");
    const { items, total } = await summary(doc, session);
    if (
      items.length !== data.items.length ||
      items.some(
        (i, n) =>
          !i.product.equals(data.items[n].product) ||
          i.price !== data.items[n].price ||
          i.quantity !== data.items[n].quantity,
      )
    )
      fail(409, "Cart changed. Refresh and review again.");
    for (const i of items) {
      const r = await Product.updateOne(
        { _id: i.product, deleted: false, stock: { $gte: i.quantity } },
        { $inc: { stock: -i.quantity } },
        { session },
      );
      if (!r.modifiedCount) fail(409, "Stock changed. Review your cart.");
    }
    const order = new Order({
      user: user._id,
      name: data.name,
      email: user.email,
      phone: data.phone,
      address: address.toObject(),
      items,
      total,
      history: [{ status: "Placed", at: new Date() }],
    });
    await order.save({ session });
    doc.items = [];
    await doc.save({ session });
    return order;
  });
  res.status(201).json(result);
}
export async function orders({ user, baseUrl, path }, res) {
  res.json(
    await Order.find(path.startsWith("/admin/") ? {} : { user: user._id }).sort(
      { createdAt: -1 },
    ),
  );
}
const next = {
  Placed: ["Confirmed", "Cancelled"],
  Confirmed: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
};
export async function status({ params, body }, res) {
  const key = id.parse(params.id),
    { status } = z.strictObject({ status: str() }).parse(body);
  res.json(
    await m.connection.transaction(async (session) => {
      const o = await Order.findById(key).session(session);
      if (!o) fail(404, "Unknown order");
      if (!next[o.status]?.includes(status))
        fail(409, "Invalid order transition");
      if (status === "Cancelled")
        for (const i of o.items)
          await Product.updateOne(
            { _id: i.product },
            { $inc: { stock: i.quantity } },
            { session },
          );
      o.status = status;
      o.history.push({ status, at: new Date() });
      return o.save({ session });
    }),
  );
}
