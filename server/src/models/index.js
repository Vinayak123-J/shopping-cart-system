import m from "mongoose";
const id = m.Schema.Types.ObjectId;
const model = (name, fields) =>
  m.model(
    name,
    new m.Schema(fields, {
      timestamps: true,
      optimisticConcurrency: true,
      collection:
        (process.env.NODE_ENV === "test"
          ? "test_" + process.env.TEST_RUN + "_"
          : "") +
        name.toLowerCase() +
        "s",
    }),
  );
const address = { street: String, city: String, state: String, pin: String };
export const User = model("User", {
  name: String,
  email: { type: String, unique: true },
  hash: { type: String, select: false },
  version: { type: Number, default: 0 },
  role: { type: String, default: "customer", enum: ["admin", "customer"] },
  addresses: [address],
});
export const Product = model("Product", {
  name: String,
  category: String,
  description: String,
  image: String,
  price: { type: Number, min: 1 },
  stock: { type: Number, min: 0 },
  deleted: { type: Boolean, default: false },
  rank: { type: Number, default: -1 },
});
export const Cart = model("Cart", {
  user: { type: id, unique: true },
  items: [{ _id: false, product: id, quantity: Number }],
});
export const Order = model("Order", {
  user: { type: id, index: true },
  name: String,
  email: String,
  phone: String,
  address,
  items: [
    {
      _id: false,
      product: id,
      name: String,
      quantity: Number,
      price: Number,
      image: String,
    },
  ],
  total: Number,
  payment: { type: String, default: "Cash on Delivery" },
  status: { type: String, default: "Placed" },
  history: [{ status: String, at: Date }],
});
