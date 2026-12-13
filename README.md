# Shopping Cart System

A React and Express store with a persistent cart, account management and cash-on-delivery checkout. One MongoDB Atlas database serves both customer and admin views.

![Catalog](docs/desktop.jpg)

## Try it locally

Use Node.js 24, npm, Git and a MongoDB Atlas cluster with transactions enabled. The commands below use PowerShell from the repository root.

1. Create an Atlas database user with readWrite on shoppingcart. Allow your current IP only. Copy the Node.js driver URI privately and put shoppingcart in its database path. Percent-encode special characters in credentials.
2. Install dependencies and create the local configuration once.

~~~powershell
npm ci --prefix server
npm ci --prefix client
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
~~~

3. Edit server/.env locally. Never put credentials in example files, screenshots or Vite variables.

| Variable | Purpose |
|---|---|
| MONGODB_URI | Atlas URI including the database name |
| JWT_SECRET | Unique random signing secret of at least 32 characters |
| ADMIN_EMAIL, ADMIN_PASSWORD | First admin bootstrap only. Use a fresh email and a unique password of 10 or more characters with a letter and digit, up to 72 UTF-8 bytes. Clear these values after use. |
| PORT | API port, default 4000. Keep the Vite proxy in sync. |
| NODE_ENV | Set to production behind an HTTPS reverse proxy to enable Secure cookies |

4. Run these from the repository root. The seed adds missing sample slots without resetting existing stock. The admin script refuses to overwrite accounts.

~~~powershell
npm run seed --prefix server
npm run admin --prefix server
npm start --prefix server
~~~

5. In a second terminal run `npm run dev --prefix client`. Open the Vite URL. Check `/api/health` for database connectivity. For deployment run `npm run build --prefix client`, serve client/dist with SPA fallback and proxy /api to the loopback server on the same host. Use HTTPS. The in-memory login limiter is intended for a single server process.

## Shopping and fulfillment

Search by name, choose a category and sort by price together. Each page shows up to 12 products. The 30 sample products span Tech, Style, Home, Kitchen and Sport. Product descriptions and remote image links come from [DummyJSON](https://dummyjson.com/products). INR prices and inventory are illustrative. Replace demo assets before commercial use.

Register, sign in, edit your name or email and change your password using the current password. Signing out invalidates existing sessions. Each account has a separate cart and address book. The cart badge counts units. Use the quantity controls to change the order. A cart does not reserve stock.

Save an Indian delivery address, enter recipient details and review the order. Checkout compares reviewed quantities and prices against fresh database values, deducts available stock, snapshots the items and address, and clears the cart in one transaction. No payment is collected online. The confirmation shows the order ID. Follow status history under Orders.

Admins use the catalog to add, edit or retire products and Manage to update orders. Placed → Confirmed → Shipped → Delivered. Cancellation before shipping restores stock once. Admins can see fulfillment information for all orders.

![Product details](docs/detail.jpg)
<img src="docs/mobile.jpg" width="320" alt="Mobile storefront">

## API

All routes below start with /api. Use JSON for every mutation, including an empty object for logout and DELETE. Authentication uses an eight-hour JWT in an HttpOnly SameSite=Strict cookie. The server reads the role from the database. Errors return an error string. Prices are integer paise.

| Methods and path | Access and behavior |
|---|---|
| GET /health | API and database state |
| POST /register, POST /login | Name, email and password for registration. Email and password for login. Failed login limit of eight per IP per 15 minutes |
| POST /logout | Sign out |
| GET, PATCH /me | Own profile. Submit name and email to edit |
| PUT /password | Submit current and password |
| POST /addresses, PUT or DELETE /addresses/:id | Own street, city, state and six-digit pin |
| GET /products | Public q, cat, sort (featured, asc, desc) and page parameters |
| GET /products/:id | Public detail |
| POST /products, PUT or DELETE /products/:id | Admin. Name, description, category, image HTTPS URL, price, stock |
| GET /cart | Own items, total and count |
| POST, PUT or DELETE /cart/:productId | Add quantity, replace quantity or remove line |
| POST /orders | Submit name, phone, addressId and reviewed items with product, quantity and price |
| GET /orders | Own history and status timeline |
| GET /admin/orders, PATCH /admin/orders/:id | Admin fulfillment queue and status changes |

## Verification

Run `npm test --prefix server` with Atlas connectivity. Supertest creates random test collections in the selected database and drops only those collections when finished. Tests exercise authorization, validation, duplicate emails, password changes, address ownership, product queries, two carts, rollback, simultaneous checkout, order snapshots, status changes and rate limits.

Use `npm audit --prefix server` and `npm audit --prefix client` to check the locked dependencies. Never commit .env, dependencies or built files.

## Single-service hosting

The production Express server serves client/dist, including direct links to React routes. GET /api/ready returns 200 only with an active database connection. GET /api/health reports process and database status.

The optional render.yaml blueprint uses one free Node web service in Singapore. In Render choose New → Blueprint and connect your repository. Review the plan before creating the service. Render generates a separate JWT_SECRET. Enter MONGODB_URI in the hosting dashboard only. Use a dedicated least-privilege database user and a separate database for a public demo. Never expose the local admin password, signing secret or a full .env file to the client. Do not enable public access until previously exposed credentials have been rotated.

A cloud host cannot use a home-IP-only Atlas rule. Review the service's Connect → Outbound ranges. These are shared with other services in that region. Allow only approved addresses in Atlas, never unrestricted access. If the original IP-only policy must remain, leave the app local. After provisioning, check /api/ready, /api/products and a direct /orders visit over HTTPS. A free service can sleep when idle.

For a separate database, run the seed and admin scripts once against that database from a trusted, allowed machine. Do not run bootstrap scripts on every deploy. Remove the bootstrap password from the environment once complete.
