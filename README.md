# React E-Commerce Website

A modern e-commerce web application built with **React 19**, featuring product browsing, shopping cart management, and user authentication.

## Features

- **Product Catalog** — Browse products by categories (laptops, smartphones, shirts, shoes, watches, etc.) loaded from **Supabase** (catalog data originally imported from the [DummyJSON API](https://dummyjson.com/))
- **Product Details** — View product descriptions, images, pricing, and reviews
- **Shopping Cart** — Add/remove items, adjust quantities, with persistent storage via `localStorage`
- **User Authentication** — Sign up, log in, logout, and persistent sessions powered by **Supabase Auth**
- **User Roles** — Every new account is created as a regular `user`; admins can promote users from the **Admin Panel** (`/admin`)
- **Admin Panel** — Manage users, add/delete products, and review customer orders (confirm or reject)
- **Checkout & Orders** — Logged-in customers place orders saved in Supabase as `pending` until an admin confirms or rejects them. Choose **Cash on Delivery** or pay by card through **Stripe Checkout in sandbox/test mode**
- **Profile Page** — `/profile` shows the customer's account details, order history with status/payment filters, order totals, and lets them update their first and last name. Reachable from the account name in the header and the footer
- **Protected Routes** — Cart, checkout, profile and Admin Panel require the right access (authenticated users / admins)
- **Animations** — Page transitions and UI animations using **Framer Motion**
- **Responsive Design** — Optimized for various screen sizes with modern CSS
- **Toast Notifications** — User-friendly feedback with **React Hot Toast**

## Tech Stack

| Technology       | Purpose                       |
| ---------------- | ------------------------------ |
| React 19         | UI framework                  |
| React Router v7  | Client-side routing           |
| Supabase Auth    | User authentication & sessions |
| Supabase Database | Products, categories & orders storage |
| Supabase Edge Functions | Stripe checkout session creation, payment verification & webhook |
| Stripe Checkout (test mode) | Hosted card/wallet payments for sandbox checkout |
| localStorage     | Shopping cart persistence      |
| Framer Motion    | Page/component animations     |
| Swiper           | Product image sliders         |
| React Hot Toast  | Notification toasts           |
| React Icons      | Icon library                  |
| DummyJSON API    | Catalog source imported into Supabase by the sync script |
| Tailwind CSS v4  | Utility-first styling for the admin panel & checkout additions |
| Vite 8           | Build tooling & dev server    |

## Getting Started

### Prerequisites

- Node.js (v20.19 or later, or v22.12+)
- npm

### Installation

1. Clone the repository:
   ```bash
   git clone <repo-url>
   cd reactecommercewebsite
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the project root (see `.env.example`):
   ```env
   VITE_SUPABASE_URL=your-supabase-url
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

   Open [http://localhost:5173](http://localhost:5173) to view it in the browser.

### Available Scripts

| Command           | Description                     |
| ----------------- | ------------------------------- |
| `npm run dev`     | Start development server       |
| `npm run build`   | Build for production (`dist/`) |
| `npm run preview` | Preview the production build   |
| `npm run db:setup`| Apply `supabase/setup.sql` via Management API (needs `SUPABASE_ACCESS_TOKEN`) |
| `npm run sync`    | Re-import DummyJSON catalog into Supabase (needs `SUPABASE_SERVICE_ROLE_KEY`) |
| `npm run stripe:setup` | Create the Stripe sandbox webhook endpoint, save its secret in `.env`, and push Stripe secrets to Supabase (needs `STRIPE_SECRET_KEY`) |
| `npm run functions:deploy` | Deploy the three Stripe Edge Functions to Supabase (needs `SUPABASE_ACCESS_TOKEN` with Edge Functions write permission) |

## Authentication

Authentication is handled by **Supabase Auth** through `src/context/authcontext.jsx`
and `src/supabaseClient.js`. Sessions are persisted and refreshed automatically
by the Supabase client.

1. Add your Supabase project credentials to `.env`:
   ```env
   VITE_SUPABASE_URL=your-supabase-url
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
2. In the Supabase Dashboard, open **Authentication → URL Configuration** and set
   the **Site URL** to your app URL (for local development: `http://localhost:5173`).
   Add it to **Redirect URLs** as well so email confirmation links return to the app.
3. If **Confirm email** is enabled in **Authentication → Providers → Email**, new
   users must click the confirmation link before they can sign in.

### User roles & admin panel

Every account has a row in the `public.profiles` table (created automatically by
a database trigger). New accounts always start with `role = 'user'`, even if
someone tampers with signup metadata.

- **Make someone the first admin:** in Supabase Dashboard → **Table Editor** →
  `profiles`, set that user's `role` to `admin` (or run
  `update public.profiles set role = 'admin' where email = 'you@example.com';`
  in the SQL Editor).
- **Admins manage the store from the dashboard only:** signing in as an admin
  lands on the dashboard (`/admin` → `/admin/users`). Customer shopping pages
  (Home, All Products, product details, cart, checkout, login/signup) redirect
  admins back to the dashboard. The admin header shows only the Admin Dashboard
  link, the account badge and logout, and the dashboard has no storefront
  footer or "Back to store" button.
- **Admin Panel:** admins see an **Admin** link in the header (and an Admin
  badge next to their name). `/admin` has three tabs:
  - **Users** (`/admin/users`) — lists customer accounts only (admin accounts
    are hidden from the table); promote a customer to admin with the **Make
    admin** button. Admins cannot change their own role, so there is always at
    least one admin.
  - **Products** (`/admin/products`) — search/filter the catalog, add new
    products (ids are generated automatically) and delete products.
  - **Orders** (`/admin/orders`) — see customers' purchases with items,
    shipping details and totals; confirm or reject pending orders.
- **Profile page:** signed-in customers can open `/profile` (the account name
  in the header or **My Profile & Orders** in the footer) to view their account
  details, edit their first/last name, see order statistics and browse their
  own order history filtered by status. Admins are redirected to the dashboard.
- **Security:** enforced in the database. `profiles` is readable only by the
  owner or an admin. Customers may update only their own `first_name` and
  `last_name` (column-level `UPDATE` privileges + RLS); email and role stay
  read-only. Role changes go through the `set_user_role()` RPC which checks
  `public.is_admin()` server-side — regular users cannot promote themselves.
  Product writes and order status changes (`set_order_status()` RPC) are
  admin-only as well. Customers can only read/create their own orders and
  every new order must start as `pending`.

## Database (Supabase)

The app reads all products and categories directly from Supabase (no runtime
calls to DummyJSON). Data access lives in `src/services/catalog.js`; the
`products` table mirrors the DummyJSON API field-for-field (all 22 product
fields keep their original camelCase names, including nested
`dimensions`, `reviews`, and `meta`). The `categories` table only stores
`slug` and `name`; the DummyJSON category `url` is not stored or needed.
`products.category` is a foreign key referencing `categories.slug`
(`products_category_fkey`), so every product must belong to an existing
category and a category cannot be deleted while products still use it.

Home, the quick category filters and the footer highlight the same 8 featured
categories as before (`FEATURED_CATEGORY_SLUGS` in `src/services/catalog.js`),
while their names and images are loaded from Supabase. The other 10 categories
remain available in the `categories` table for category pages and future use.
The `beauty`, `fragrances`, `furniture`, `groceries`, `home-decoration` and
`kitchen-accessories` categories (and their products) were removed.

- `supabase/schema.sql` — creates the catalog tables, indexes and read-only RLS policies
- `supabase/auth.sql` — `profiles` table, signup trigger, role helpers and admin policies
- `supabase/admin-features.sql` — admin product writes, `orders` table and order-status RPC
- `supabase/profile-features.sql` — migration that lets customers update their own first/last name (already applied to this project; run it once on other existing databases with `node scripts/apply-supabase-setup.mjs supabase/profile-features.sql`)
- `supabase/seed.sql` — snapshot of the API catalog (117 products, 18 categories)
- `supabase/setup.sql` — `schema.sql` + `auth.sql` + `seed.sql` + `admin-features.sql` combined (easiest one-time setup)

### First-time setup

**Option A — SQL Editor (no extra keys needed):**

1. Open your Supabase Dashboard → **SQL Editor**.
2. Paste the contents of `supabase/setup.sql` and click **Run**.
   This creates the tables and saves all current API data.

**Option B — from the CLI with a Personal Access Token:**

1. Create a token at https://supabase.com/dashboard/account/tokens
2. Add it to `.env` (never commit it): `SUPABASE_ACCESS_TOKEN=sbp_...`
3. Run `npm run db:setup` — it applies `supabase/setup.sql` through the
   Supabase Management API and verifies the row counts.

### Sync API data again later

1. Get a server-side secret key from Supabase Dashboard → **Project Settings → API Keys**
   (the `sb_secret_...` key, or the legacy `service_role` key).
2. Add it to `.env` (never commit it, never prefix it with `VITE_`):
   ```env
   SUPABASE_SERVICE_ROLE_KEY=your-secret-key
   ```
3. Run:
   ```bash
   npm run sync
   ```

The script fetches every product and category from DummyJSON, upserts them in
batches, removes rows the API no longer returns, and checks the final row counts.
If the API ever adds a new field, the script stops with an error listing the
missing columns so nothing gets dropped silently.

## Stripe Sandbox (Test Mode)

Card checkout uses **Stripe Hosted Checkout** through three Supabase Edge
Functions, so the Stripe secret key never reaches the React app:

- `create-checkout-session` — validates the signed-in user and their cart items
  against the `products` table (prices and totals are recalculated on the
  server), creates a `pending` / `unpaid` order, then returns a Stripe Checkout
  URL.
- `verify-checkout-session` — called when Stripe redirects back to
  `/checkout?session_id=...`; verifies the session belongs to the user and marks
  the order `paid` once Stripe confirms payment.
- `stripe-webhook` — receives Stripe webhook events
  (`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`, `checkout.session.expired`) and
  updates the order's `payment_status` / `paid_at` in the background.

Only test-mode keys are accepted: `sk_test_...` / `rk_test_...` for the secret
key and Stripe test cards (for example `4242 4242 4242 4242`, any future expiry
date, any CVC) at checkout. Cash on Delivery still creates an order directly in
Supabase and is marked unpaid.

### One-time sandbox setup

1. In the Stripe Dashboard with **Test mode** enabled, copy the **Secret key**
   (`sk_test_...`) from **Developers → API keys** and add it to `.env`:
   ```env
   STRIPE_SECRET_KEY=sk_test_...
   ```
   (Optional: add `APP_URL` to `.env` if the app is hosted somewhere other than
   where the browser sends its `Origin` header.)
2. Run:
   ```bash
   npm run stripe:setup
   ```
   This creates a test-mode webhook endpoint at
   `<VITE_SUPABASE_URL>/functions/v1/stripe-webhook`, saves the generated
   `STRIPE_WEBHOOK_SECRET` into `.env`, and sends both secrets to Supabase. If
   the Management API token cannot update Edge Function secrets, add
   `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` manually in Supabase
   Dashboard → **Edge Functions → Secrets**.
3. Edge Functions must be deployed (already done for this project). After
   editing files under `supabase/functions/`, deploy them again with:
   ```bash
   npm run functions:deploy
   ```
   `stripe-webhook` must keep JWT verification **disabled** (Stripe signs its
   requests instead of sending a Supabase JWT); the deploy script sets this
   automatically.

When a customer chooses **Credit / Debit Card**, the cart stays saved until they
return from Stripe and payment is verified. The Admin → **Orders** tab shows both
the order status (`pending` / `confirmed` / `rejected`) and payment status
(`unpaid` / `paid` / `failed` / `refunded`).

## Project Structure

```
src/
├── components/
│   ├── header.jsx
│   ├── topheader.jsx
│   ├── bottumheader.jsx
│   ├── Heroslider.jsx
│   ├── Home.jsx
│   ├── Login.jsx
│   ├── createAcount.jsx
│   ├── categorypage.jsx
│   ├── pagetransition.jsx
│   ├── taostmessage.jsx
│   ├── ProtectedRoute.jsx
│   ├── AdminRoute.jsx        # Admin-only route guard
│   ├── Admin.jsx             # Admin Panel layout (Users / Products / Orders tabs)
│   ├── admin/
│   │   ├── UsersAdmin.jsx    # User role management
│   │   ├── ProductsAdmin.jsx # Add/delete products
│   │   ├── OrdersAdmin.jsx   # View and confirm/reject customer orders
│   │   ├── confirmToast.jsx  # Toast-based confirmation dialogs
│   │   └── ui.js             # Shared Tailwind class tokens
│   ├── checkout.jsx          # Checkout form, Stripe redirect & payment verification
│   ├── Profile.jsx           # Customer account details, profile editing & order history
│   └── slidProduct/
│       ├── products.jsx
│       ├── productsDetails.jsx
│       ├── sliderProduct.jsx
│       ├── productloading.jsx
│       ├── productdetailsloading.jsx
│       └── cart.jsx
├── context/
│   ├── authcontext.jsx       # Supabase Auth context (signup, login, logout, session)
│   └── contextcategory.jsx   # Cart context
├── services/
│   ├── catalog.js            # Supabase queries for products & categories
│   ├── orders.js             # Create customer orders at checkout
│   ├── profile.js            # Customer profile updates and own order history
│   └── admin.js              # Users, product writes and order status for admins
├── footer.jsx
├── supabaseClient.js
├── App.jsx
└── main.jsx
scripts/
├── apply-supabase-setup.mjs # Apply supabase/setup.sql via Management API
├── sync-supabase.mjs        # Sync DummyJSON catalog -> Supabase
├── setup-stripe.mjs         # Create Stripe sandbox webhook + push secrets
└── deploy-functions.mjs     # Deploy the Stripe Edge Functions
supabase/
├── schema.sql              # products + categories tables, RLS, indexes
├── auth.sql                # profiles, role trigger/functions, admin RLS
├── admin-features.sql      # product admin writes, orders table (incl. Stripe payment fields), order-status RPC
├── profile-features.sql    # customer self-service profile update policy/privileges
├── seed.sql                # Pruned API snapshot (117 products, 18 categories)
├── setup.sql               # schema.sql + auth.sql + seed.sql + admin-features.sql
└── functions/
    ├── create-checkout-session/index.ts
    ├── verify-checkout-session/index.ts
    ├── stripe-webhook/index.ts
    └── _shared/            # CORS, errors, Stripe client, Supabase admin helpers
```

## License

This project is for educational/demonstration purposes.
