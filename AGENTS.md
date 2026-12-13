# Shopping Cart System
Build a responsive React (Vite), Node.js, Express and MongoDB Atlas (Mongoose) store. Shopping cart is central. Authentication, profile, products, cart and orders share a login, database and UI. Customers shop and admins alone manage products and change order status.
- Use /client and /server. REST under /api with routes, controllers, models and middleware.
- Secrets only in .env. Commit .env.example, never .env.
- bcrypt passwords, JWT in httpOnly cookies. Rate limit login and bootstrap admin from environment.
- Validate client and server inputs. Central error handling. Users access only their own profile, addresses, cart and orders. Require current password for changes.
- Combine product search, category, price sort and pagination. Include detail pages, stock and loading, empty and error states. Seed 30 products across five categories.
- Persist each cart, show navbar count, enforce stock and positive quantities, calculate totals from database prices on server.
- Support address management, checkout review and cash on delivery. Snapshot prices and address, atomically deduct stock and clear cart. Show order ID and history with Placed, Confirmed, Shipped, Delivered and Cancelled statuses.
- Test each module before claiming completion. Cover API failures, duplicate email, isolation, totals, orders, mobile and both roles in browser. Document setup, variables, routes and screenshots. Check Git history for secrets before private push.
