# React E-Commerce Website

A modern e-commerce web application built with **React 19**, featuring product browsing, shopping cart management, and user authentication.

## Features

- **Product Catalog** — Browse products by categories (laptops, smartphones, shirts, shoes, watches, etc.) using the [DummyJSON API](https://dummyjson.com/)
- **Product Details** — View product descriptions, images, pricing, and reviews
- **Shopping Cart** — Add/remove items, adjust quantities, with persistent storage via `localStorage`
- **User Authentication** — Sign up, log in, logout, and persistent sessions stored locally in the browser (demo-only, no backend required)
- **Protected Routes** — Cart page is accessible only to authenticated users
- **Animations** — Page transitions and UI animations using **Framer Motion**
- **Responsive Design** — Optimized for various screen sizes with modern CSS
- **Toast Notifications** — User-friendly feedback with **React Hot Toast**

## Tech Stack

| Technology       | Purpose                       |
| ---------------- | ------------------------------ |
| React 19         | UI framework                  |
| React Router v7  | Client-side routing           |
| localStorage     | Local account & session store |
| Framer Motion    | Page/component animations     |
| Swiper           | Product image sliders         |
| React Hot Toast  | Notification toasts           |
| React Icons      | Icon library                  |
| DummyJSON API    | Product data source           |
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

## Authentication

Accounts are stored in the browser's `localStorage` (keys `shop_auth_users` and
`shop_auth_session`). This means login works immediately with no server setup,
but accounts are per-browser and are **not** production-grade security.

To reset all local accounts, open DevTools → Application → Local Storage and
delete the `shop_auth_users` and `shop_auth_session` keys.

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
│   └── slidProduct/
│       ├── products.jsx
│       ├── productsDetails.jsx
│       ├── sliderProduct.jsx
│       ├── productloading.jsx
│       ├── productdetailsloading.jsx
│       └── cart.jsx
├── context/
│   ├── authcontext.jsx       # Supabase authentication context
│   └── contextcategory.jsx   # Cart state & category definitions
├── footer.jsx
├── supabaseClient.js
├── App.jsx
└── main.jsx
```

## License

This project is for educational/demonstration purposes.
