import React, { useState, useEffect, createContext, useContext } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useNavigate,
  useParams,
  useSearchParams,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  ShoppingBag,
  ShoppingCart,
  Search,
  UserRound,
  ArrowUpRight,
  Plus,
  Minus,
  Trash2,
  Headphones,
  Shirt,
  Armchair,
  Utensils,
  Bike,
  LayoutGrid,
  ArrowRight,
  LogOut,
  Package,
  CheckCircle2,
  Pencil,
} from "lucide-react";
import "./style.css";
const Context = createContext(null);
const useShop = () => useContext(Context);
const categories = ["Tech", "Style", "Home", "Kitchen", "Sport"];
const money = (n) =>
  (n / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  });
const values = (e) => Object.fromEntries(new FormData(e.currentTarget));
async function api(path, method = "GET", body = {}) {
  const res = await fetch(
    "/api/" + path,
    method === "GET"
      ? {}
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  if (res.status === 204) return;
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(Error(data.error || "Request failed"), {
      status: res.status,
    });
  return data;
}
function useLoad(url, rev = 0) {
  const [result, set] = useState({});
  useEffect(() => {
    let live = true;
    set({});
    api(url)
      .then((data) => live && set({ data }))
      .catch((e) => live && set({ error: e.message }));
    return () => {
      live = false;
    };
  }, [url, rev]);
  return [
    result.data,
    result.error ? (
      <p role="alert">
        {result.error} <button onClick={() => location.reload()}>Retry</button>
      </p>
    ) : (
      <p role="status">Loading…</p>
    ),
  ];
}
const blank = { count: 0, items: [], total: 0 };
function App() {
  const [user, setUser] = useState(null),
    [cart, setCart] = useState(blank),
    [busy, setBusy] = useState(false),
    [notice, msg] = useState(""),
    [ready, setReady] = useState(false);
  const nav = useNavigate(),
    loc = useLocation();
  const admin = user?.role === "admin";
  useEffect(() => {
    msg("");
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => msg(""), 4500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  async function session(u) {
    setUser(u);
    setCart(u ? await api("cart") : blank);
  }
  useEffect(() => {
    api("me")
      .then(session)
      .catch((e) => {
        if (e.status !== 401)
          msg("Could not load your account. Refresh to retry.");
      })
      .finally(() => setReady(true));
  }, []);
  async function act(fn) {
    if (busy) return;
    setBusy(true);
    msg("");
    try {
      await fn();
    } catch (e) {
      if (e.status === 401 && user) {
        await session(null);
        nav("/login");
      }
      msg(e.message);
    } finally {
      setBusy(false);
    }
  }
  function update(key, method = "POST", quantity = 1) {
    if (!user)
      return nav("/login", { state: { back: loc.pathname + loc.search } });
    act(async () => {
      setCart(await api("cart/" + key, method, { quantity }));
      if (method === "POST") msg("Added to cart");
    });
  }
  const guard = (el, staff = false) =>
    !user ? (
      <Navigate replace to="/login" state={{ back: loc.pathname }} />
    ) : staff && !admin ? (
      <Navigate replace to="/" />
    ) : (
      el
    );
  return (
    <Context.Provider
      value={{
        user,
        setUser,
        admin,
        cart,
        setCart,
        act,
        update,
        busy,
        session,
        msg,
        nav,
      }}
    >
      <header>
        <nav>
          <Link className="brand" to="/">
            <span>
              <ShoppingBag />
            </span>
            Shopping Cart System
          </Link>
          <form
            key={loc.search}
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              const p = new URLSearchParams(
                loc.pathname === "/" ? loc.search : "",
              );
              p.set("q", values(e).q.trim());
              p.delete("page");
              nav("/?" + p);
            }}
          >
            <button aria-label="Search">
              <Search size={20} />
            </button>
            <input
              name="q"
              type="search"
              maxLength={80}
              placeholder="Search products"
              aria-label="Search products"
              defaultValue={new URLSearchParams(loc.search).get("q") || ""}
            />
          </form>
          <div className="links">
            {admin && <Link to="/admin">Manage</Link>}
            {user && (
              <Link to="/orders" aria-label="Orders">
                <Package />
                <span>Orders</span>
              </Link>
            )}
            <Link
              aria-label={user ? "Profile" : "Sign in"}
              to={user ? "/profile" : "/login"}
            >
              <UserRound />
              <span>{user ? "Profile" : "Sign in"}</span>
            </Link>
            <Link className="dark" to="/cart">
              <ShoppingCart size={19} />
              Cart <b>{cart.count}</b>
            </Link>
          </div>
        </nav>
      </header>
      {notice && (
        <button role="alert" className="toast" onClick={() => msg("")}>
          {notice} ×
        </button>
      )}
      <main>
        {!ready ? (
          <p>Loading…</p>
        ) : (
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/products/:id" element={<Detail />} />
            {["login", "register"].map((k) => (
              <Route
                key={k}
                path={"/" + k}
                element={<Auth key={k} register={k === "register"} />}
              />
            ))}
            <Route path="/profile" element={guard(<Profile />)} />
            <Route path="/cart" element={guard(<Basket />)} />
            <Route path="/checkout" element={guard(<Checkout />)} />
            <Route path="/orders" element={guard(<Orders key="own" />)} />
            <Route
              path="/admin"
              element={guard(<Orders key="all" staff />, true)}
            />
            <Route path="/admin/new" element={guard(<Editor />, true)} />
            <Route
              path="/admin/edit/:id"
              element={guard(<Detail edit />, true)}
            />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        )}
      </main>
    </Context.Provider>
  );
}
function Photo({ item }) {
  return (
    <img
      alt={item.name}
      src={item.image}
      referrerPolicy="no-referrer"
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
        e.currentTarget.parentElement.classList.add("missing");
      }}
    />
  );
}
function Catalog() {
  const [p, set] = useSearchParams(),
    [data, fallback] = useLoad("products?" + p);
  const { admin, update, busy } = useShop();
  const page = Number(p.get("page") || 1),
    cat = p.get("cat") || "All",
    q = p.get("q");
  function change(k, v) {
    const params = new URLSearchParams(p);
    params.delete("page");
    if (v) params.set(k, v);
    else params.delete(k);
    set(params);
  }
  const hero = data?.items[0];
  return (
    <>
      {hero &&
        !q &&
        cat === "All" &&
        page === 1 &&
        (!p.get("sort") || p.get("sort") === "featured") && (
          <section className="hero">
            <div>
              <small>THE FEATURED EDIT</small>
              <h1>{hero.name}</h1>
              <Link className="dark" to={"/products/" + hero._id}>
                Shop now <ArrowUpRight size={18} />
              </Link>
            </div>
            <div className="art">
              <Photo item={hero} />
            </div>
          </section>
        )}
      <div className="row title">
        <h2>
          {q ? "Results for “" + q + "”" : "Shop products"}{" "}
          {data && <sup>{data.total}</sup>}
        </h2>
        {admin && (
          <Link className="dark" to="/admin/new">
            + Product
          </Link>
        )}
      </div>
      <div className="row filters">
        <div className="chips">
          {["All", ...categories].map((c, i) => {
            const Icon = [
              LayoutGrid,
              Headphones,
              Shirt,
              Armchair,
              Utensils,
              Bike,
            ][i];
            return (
              <button
                key={c}
                className={cat === c ? "dark" : ""}
                onClick={() => change("cat", i ? c : "")}
              >
                <Icon size={16} />
                {c}
              </button>
            );
          })}
        </div>
        <select
          aria-label="Sort"
          value={p.get("sort") || "featured"}
          onChange={(e) => change("sort", e.target.value)}
        >
          <option value="featured">Sort by: Featured</option>
          <option value="asc">Price: Low to high</option>
          <option value="desc">Price: High to low</option>
        </select>
      </div>
      {!data ? (
        fallback
      ) : !data.items.length ? (
        <Empty text="No matching products" />
      ) : (
        <>
          <div className="grid">
            {data.items.map((x) => (
              <article key={x._id}>
                <Link to={"/products/" + x._id}>
                  <div className="photo">
                    <Photo item={x} />
                  </div>
                  <small>{x.category}</small>
                  <h3>{x.name}</h3>
                </Link>
                <div className="row">
                  <strong>{money(x.price)}</strong>
                  {admin && (
                    <Link
                      aria-label={"Edit " + x.name}
                      to={"/admin/edit/" + x._id}
                    >
                      <Pencil size={17} />
                    </Link>
                  )}
                  <button
                    aria-label={"Add " + x.name + " to cart"}
                    disabled={!x.stock || busy}
                    className="add"
                    onClick={() => update(x._id)}
                  >
                    {x.stock ? <Plus /> : "Sold out"}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <div className="pages">
            {Array.from({ length: data.pages }, (_, i) => (
              <button
                className={page === i + 1 ? "dark" : ""}
                key={i}
                onClick={() => {
                  change("page", i + 1);
                  window.scrollTo(0, 0);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
function Empty({ text }) {
  return (
    <section className="panel center">
      <h2>{text}</h2>
      <Link className="dark" to="/">
        Browse products
      </Link>
    </section>
  );
}
function Detail({ edit }) {
  const { id } = useParams(),
    [x, fallback] = useLoad("products/" + id),
    { admin, update, busy } = useShop();
  if (!x) return fallback;
  if (edit) return <Editor item={x} />;
  return (
    <section className="split">
      <div className="photo big">
        <Photo item={x} />
      </div>
      <div>
        <Link to="/">← Shop</Link>
        <h1>{x.name}</h1>
        <h2>{money(x.price)}</h2>
        <p>{x.description}</p>
        <p>{x.stock} in stock</p>
        <button
          disabled={!x.stock || busy}
          className="dark"
          onClick={() => update(id)}
        >
          Add to cart <ShoppingCart />
        </button>
        {admin && <Link to={"/admin/edit/" + id}>Edit product</Link>}
      </div>
    </section>
  );
}
function Field({ name, label, type = "text", ...props }) {
  return (
    <label>
      {label || name}
      <input
        required
        name={name}
        type={type}
        maxLength={100}
        pattern={type === "text" ? ".*\\S.*" : undefined}
        {...props}
      />
    </label>
  );
}
function Password({ current = false }) {
  return (
    <Field
      type="password"
      name={current ? "current" : "password"}
      label={current ? "Current password" : "Password"}
      minLength={10}
      maxLength={72}
      pattern="(?=.*[a-zA-Z])(?=.*[0-9]).{10,}"
      title="At least 10 characters, including a letter and a digit"
      onInput={(e) =>
        e.target.setCustomValidity(
          new TextEncoder().encode(e.target.value).length > 72
            ? "Use 72 bytes or fewer"
            : "",
        )
      }
    />
  );
}
function Submit({ children }) {
  return (
    <button disabled={useShop().busy} className="dark">
      {children}
      <ArrowRight size={17} />
    </button>
  );
}
function Auth({ register }) {
  const { act, session, nav } = useShop(),
    loc = useLocation();
  return (
    <form
      className="panel narrow"
      onSubmit={(e) => {
        e.preventDefault();
        const body = values(e);
        act(async () => {
          await session(
            await api(register ? "register" : "login", "POST", body),
          );
          nav(loc.state?.back || "/");
        });
      }}
    >
      <h2>{register ? "Create account" : "Welcome back"}</h2>
      {register && <Field name="name" />}
      <Field type="email" name="email" maxLength={254} />
      <Password />
      <small>10+ characters with a letter and a number</small>
      <Submit>{register ? "Register" : "Sign in"}</Submit>
      <Link state={loc.state} to={register ? "/login" : "/register"}>
        {register ? "Already registered? Sign in" : "Create an account"}
      </Link>
    </form>
  );
}
function Profile() {
  const { user, setUser, act, msg, nav, session } = useShop();
  function submit(e, change) {
    e.preventDefault();
    const form = e.currentTarget,
      data = values(e);
    act(async () => {
      if (change) {
        await api("password", "PUT", data);
        form.reset();
      } else setUser(await api("me", "PATCH", data));
      msg("Changes saved");
    });
  }
  return (
    <>
      <div className="row">
        <h2>My profile</h2>
        <button
          onClick={() =>
            act(async () => {
              await api("logout", "POST");
              await session(null);
              nav("/");
            })
          }
        >
          <LogOut /> Sign out
        </button>
      </div>
      <div className="split">
        <form className="panel" onSubmit={(e) => submit(e, false)}>
          <Field name="name" defaultValue={user.name} />
          <Field
            name="email"
            type="email"
            defaultValue={user.email}
            maxLength={254}
          />
          <Submit>Save profile</Submit>
        </form>
        <form className="panel" onSubmit={(e) => submit(e, true)}>
          <Password current />
          <Password />
          <Submit>Change password</Submit>
        </form>
      </div>
      <Addresses />
    </>
  );
}

function Editor({ item: x = {} }) {
  const { nav, act } = useShop(),
    key = x._id;
  return (
    <form
      className="panel narrow"
      onSubmit={(e) => {
        e.preventDefault();
        const body = values(e);
        body.price = Math.round(Number(body.price) * 100);
        body.stock = Number(body.stock);
        act(async () => {
          await api(
            key ? "products/" + key : "products",
            key ? "PUT" : "POST",
            body,
          );
          nav("/");
        });
      }}
    >
      <h2>{key ? "Edit" : "New"} product</h2>
      <Field name="name" maxLength={140} defaultValue={x.name} />
      <label>
        Category
        <select name="category" defaultValue={x.category}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <Field name="description" maxLength={1200} defaultValue={x.description} />
      <Field
        name="image"
        label="Image URL"
        type="url"
        pattern="https://.+"
        maxLength={1000}
        defaultValue={x.image}
      />
      <Field
        name="price"
        label="Price (₹)"
        type="number"
        step=".01"
        min=".01"
        max="1000000"
        defaultValue={key ? x.price / 100 : ""}
      />
      <Field
        name="stock"
        type="number"
        min="0"
        max="10000"
        defaultValue={x.stock}
      />
      <Submit>Save product</Submit>
      {key && (
        <button
          type="button"
          onClick={() =>
            confirm("Remove this product from the store?") &&
            act(async () => {
              await api("products/" + key, "DELETE");
              nav("/");
            })
          }
        >
          Delete product
        </button>
      )}
    </form>
  );
}
const format = (a) => [a.street, a.city, a.state, a.pin].join(", ");
function Addresses({ selected, select }) {
  const { user, setUser, act } = useShop(),
    [edit, set] = useState(null);
  return (
    <section className="panel">
      <div className="row">
        <h3>Delivery addresses</h3>
        <button onClick={() => set({})}>+ Add address</button>
      </div>
      {user.addresses.map((a) => (
        <div className="row line" key={a._id}>
          <label>
            {select && (
              <input
                type="radio"
                name="address"
                checked={selected === a._id}
                onChange={() => select(a._id)}
              />
            )}
            {format(a)}
          </label>
          <button aria-label="Edit address" onClick={() => set(a)}>
            <Pencil size={18} />
          </button>
          <button
            aria-label="Delete address"
            onClick={() =>
              confirm("Delete address?") &&
              act(async () => {
                setUser(await api("addresses/" + a._id, "DELETE"));
                set(null);
                if (selected === a._id) select?.("");
              })
            }
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      {(edit || !user.addresses.length) && (
        <form
          key={edit?._id || "add"}
          onSubmit={(e) => {
            e.preventDefault();
            const data = values(e);
            act(async () => {
              const key = edit?._id;
              const u = await api(
                key ? "addresses/" + key : "addresses",
                key ? "PUT" : "POST",
                data,
              );
              setUser(u);
              select?.(key || u.addresses.at(-1)._id);
              set(null);
            });
          }}
        >
          <Field
            name="street"
            label="Street and apartment"
            maxLength={200}
            defaultValue={edit?.street}
          />
          <Field name="city" defaultValue={edit?.city} />
          <Field name="state" defaultValue={edit?.state} />
          <Field
            name="pin"
            label="PIN code"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            defaultValue={edit?.pin}
          />
          <Submit>Save address</Submit>
          {!!user.addresses.length && (
            <button type="button" onClick={() => set(null)}>
              Cancel
            </button>
          )}
        </form>
      )}
    </section>
  );
}
function Summary({ data, children }) {
  return (
    <aside className="panel">
      <h3>Order summary</h3>
      {data.items.map((x) => (
        <div className="row" key={x.product}>
          <span>
            {x.quantity} × {x.name}
          </span>
          <strong>{money(x.quantity * x.price)}</strong>
        </div>
      ))}
      <hr />
      <div className="row">
        <strong>Total</strong>
        <h3>{money(data.total)}</h3>
      </div>
      <p>Cash on delivery</p>
      {children}
    </aside>
  );
}
function Basket() {
  const { cart, setCart, update, act, busy } = useShop();
  useEffect(() => {
    act(async () => setCart(await api("cart")));
  }, []);
  if (!cart.count) return <Empty text="Your cart is empty" />;
  return (
    <>
      <h2>Shopping cart</h2>
      <div className="split">
        <div>
          {cart.items.map((x) => (
            <div key={x.product} className="line row">
              <Photo item={x} />
              <div>
                <h3>{x.name}</h3>
                {money(x.price)} · {x.stock} available
                <div className="counter">
                  <button
                    aria-label="Decrease"
                    disabled={busy || x.quantity <= 1}
                    onClick={() => update(x.product, "PUT", x.quantity - 1)}
                  >
                    <Minus />
                  </button>
                  {x.quantity}
                  <button
                    aria-label="Increase"
                    disabled={busy || x.quantity >= x.stock}
                    onClick={() => update(x.product, "PUT", x.quantity + 1)}
                  >
                    <Plus />
                  </button>
                </div>
              </div>
              <button
                aria-label="Remove"
                onClick={() => update(x.product, "DELETE")}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
        <Summary data={cart}>
          {cart.items.some((i) => i.quantity > i.stock) ? (
            <p>Reduce quantity or remove unavailable products.</p>
          ) : (
            <Link className="dark" to="/checkout">
              Checkout <ArrowRight />
            </Link>
          )}
        </Summary>
      </div>
    </>
  );
}
function Checkout() {
  const { user, cart, setCart, act, nav, busy } = useShop();
  const [key, select] = useState(user.addresses[0]?._id),
    [review, set] = useState(null),
    [details, save] = useState({ name: user.name });
  const address = user.addresses.find((a) => a._id === key);
  if (!cart.count) return <Empty text="Your cart is empty" />;
  return (
    <>
      <h2>{review ? "Review your order" : "Checkout"}</h2>
      <div className="split">
        <div>
          {review ? (
            <section className="panel">
              <h3>{details.name}</h3>
              {details.phone}
              <p>{format(address)}</p>
              <button onClick={() => set(null)}>Edit delivery details</button>
            </section>
          ) : (
            <>
              <Addresses selected={key} select={select} />
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  save(values(e));
                  set(true);
                  window.scrollTo(0, 0);
                }}
              >
                <Field
                  name="name"
                  label="Recipient name"
                  defaultValue={details.name}
                />
                <Field
                  name="phone"
                  label="Mobile number"
                  type="tel"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  defaultValue={details.phone}
                />
                {address ? (
                  <Submit>Review order</Submit>
                ) : (
                  <p>Save and select an address to continue.</p>
                )}
              </form>
            </>
          )}
        </div>
        <Summary data={cart}>
          {review && (
            <button
              className="dark"
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const order = await api("orders", "POST", {
                    ...details,
                    addressId: key,
                    items: cart.items.map(({ product, quantity, price }) => ({
                      product,
                      quantity,
                      price,
                    })),
                  });
                  setCart(blank);
                  nav("/orders", { state: { id: order._id }, replace: true });
                })
              }
            >
              Place order
            </button>
          )}
        </Summary>
      </div>
    </>
  );
}
const flow = {
  Placed: ["Confirmed", "Cancelled"],
  Confirmed: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
};
function Orders({ staff = false }) {
  const [rev, set] = useState(0),
    [orders, fallback] = useLoad(staff ? "admin/orders" : "orders", rev),
    { act, busy } = useShop(),
    id = useLocation().state?.id;
  return (
    <>
      {id && (
        <section className="panel">
          <CheckCircle2 /> Order placed · ID {id}
        </section>
      )}
      <div className="row">
        <h2>{staff ? "Manage orders" : "My orders"}</h2>
        {staff && (
          <Link className="dark" to="/admin/new">
            + Product
          </Link>
        )}
      </div>
      {!orders ? (
        fallback
      ) : !orders.length ? (
        <Empty text="No orders yet" />
      ) : (
        orders.map((o) => (
          <section className="panel" key={o._id}>
            <div className="row">
              <strong>#{o._id}</strong>
              <b>{o.status}</b>
            </div>
            <p>
              {o.name} · {o.phone} · {format(o.address)}
            </p>
            {staff && (
              <div className="chips">
                {flow[o.status]?.map((status) => (
                  <button
                    disabled={busy}
                    key={status}
                    onClick={() =>
                      confirm("Set status to " + status + "?") &&
                      act(async () => {
                        await api("admin/orders/" + o._id, "PATCH", { status });
                        set(rev + 1);
                      })
                    }
                  >
                    {status}
                  </button>
                ))}
              </div>
            )}
            <div className="timeline">
              {o.history.map((h) => (
                <span key={h.status}>
                  {h.status} · {new Date(h.at).toLocaleString()}
                </span>
              ))}
            </div>
            <Summary data={o} />
          </section>
        ))
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
