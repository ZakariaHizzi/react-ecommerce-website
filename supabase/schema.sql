-- ============================================================================
-- E-commerce catalog schema
--
-- Mirrors the DummyJSON API data field-for-field (same camelCase names), so
-- every API field is stored without losing or renaming anything:
--   products   -> https://dummyjson.com/products
--   categories -> https://dummyjson.com/products/categories
--
-- Usage: Supabase Dashboard -> SQL Editor -> run this file (or supabase/setup.sql,
-- which also loads all current API data).
-- ============================================================================

create table if not exists public.products (
  id bigint primary key,
  title text not null,
  description text not null default '',
  category text not null,
  price numeric(12, 2) not null default 0,
  "discountPercentage" numeric(6, 2) not null default 0,
  rating numeric(3, 2) not null default 0,
  stock integer not null default 0,
  tags text[] not null default '{}',
  brand text,
  sku text unique,
  weight numeric(10, 2),
  dimensions jsonb not null default '{}'::jsonb,
  "warrantyInformation" text,
  "shippingInformation" text,
  "availabilityStatus" text,
  reviews jsonb not null default '[]'::jsonb,
  "returnPolicy" text,
  "minimumOrderQuantity" integer not null default 1,
  meta jsonb not null default '{}'::jsonb,
  images text[] not null default '{}',
  thumbnail text
);

comment on table public.products is
  'Product catalog mirrored from DummyJSON /products. All 22 API fields are kept with their original names.';
comment on column public.products.dimensions is
  'JSON object from the API: { width, height, depth }';
comment on column public.products.reviews is
  'JSON array from the API: [{ rating, comment, date, reviewerName, reviewerEmail }]';
comment on column public.products.meta is
  'JSON object from the API: { createdAt, updatedAt, barcode, qrCode }';

create table if not exists public.categories (
  slug text primary key,
  name text not null
);

comment on table public.categories is
  'Product categories mirrored from DummyJSON /products/categories.';

alter table public.products
  drop constraint if exists products_category_fkey;
alter table public.products
  add constraint products_category_fkey
  foreign key (category) references public.categories (slug)
  on update cascade on delete restrict;

create index if not exists products_category_idx on public.products (category);
create index if not exists products_price_idx on public.products (price);
create index if not exists products_rating_idx on public.products (rating desc);

-- Read-only catalog for the app; writes are done by the sync script using the
-- server-side secret/service_role key (which bypasses RLS).
alter table public.products enable row level security;
alter table public.categories enable row level security;

drop policy if exists "Products are readable by everyone" on public.products;
create policy "Products are readable by everyone"
  on public.products for select
  to anon, authenticated
  using (true);

drop policy if exists "Categories are readable by everyone" on public.categories;
create policy "Categories are readable by everyone"
  on public.categories for select
  to anon, authenticated
  using (true);

grant select on public.products to anon, authenticated;
grant select on public.categories to anon, authenticated;
