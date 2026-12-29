import { createClient } from "@supabase/supabase-js";

// Load SUPABASE_SERVICE_ROLE_KEY (and the other vars) from .env when present.
try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional if the variables are already set in the environment.
}

const API_BASE_URL = (
  process.env.PRODUCTS_API_URL || "https://dummyjson.com"
).replace(/\/$/, "");
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

const BATCH_SIZE = 50;

// Must match the columns in supabase/schema.sql (same names as the API).
const PRODUCT_COLUMNS = [
  "id",
  "title",
  "description",
  "category",
  "price",
  "discountPercentage",
  "rating",
  "stock",
  "tags",
  "brand",
  "sku",
  "weight",
  "dimensions",
  "warrantyInformation",
  "shippingInformation",
  "availabilityStatus",
  "reviews",
  "returnPolicy",
  "minimumOrderQuantity",
  "meta",
  "images",
  "thumbnail",
];

// The API returns url too, but it is not needed by the app and is not stored.
const CATEGORY_COLUMNS = ["slug", "name", "url"];

function fail(message) {
  console.error(`\n[error] ${message}\n`);
  process.exit(1);
}

function checkApiShape(label, item, allowedColumns) {
  const unknown = Object.keys(item).filter(
    (key) => !allowedColumns.includes(key),
  );
  if (unknown.length > 0) {
    throw new Error(
      `${label} has field(s) that are not in the Supabase table: ${unknown.join(", ")}. ` +
        "Add them to supabase/schema.sql and to scripts/sync-supabase.mjs first so nothing is lost.",
    );
  }
}

function toProductRow(product) {
  checkApiShape(`Product #${product.id}`, product, PRODUCT_COLUMNS);
  return {
    id: product.id,
    title: product.title,
    description: product.description,
    category: product.category,
    price: product.price,
    discountPercentage: product.discountPercentage,
    rating: product.rating,
    stock: product.stock,
    tags: product.tags ?? [],
    brand: product.brand ?? null,
    sku: product.sku,
    weight: product.weight,
    dimensions: product.dimensions ?? {},
    warrantyInformation: product.warrantyInformation,
    shippingInformation: product.shippingInformation,
    availabilityStatus: product.availabilityStatus,
    reviews: product.reviews ?? [],
    returnPolicy: product.returnPolicy,
    minimumOrderQuantity: product.minimumOrderQuantity,
    meta: product.meta ?? {},
    images: product.images ?? [],
    thumbnail: product.thumbnail,
  };
}

function toCategoryRow(category) {
  checkApiShape(`Category "${category.slug}"`, category, CATEGORY_COLUMNS);
  return {
    slug: category.slug,
    name: category.name,
  };
}

async function fetchJson(path) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(
      `API request failed: ${path} (${response.status} ${response.statusText})`,
    );
  }
  return response.json();
}

async function fetchProductsFromApi() {
  const data = await fetchJson("/products?limit=0");
  if (!Array.isArray(data.products)) {
    throw new Error("Unexpected API response: product list is missing.");
  }
  if (typeof data.total === "number" && data.products.length !== data.total) {
    throw new Error(
      `API returned ${data.products.length} products but reported total ${data.total}.`,
    );
  }
  const ids = new Set();
  for (const product of data.products) {
    if (ids.has(product.id)) {
      throw new Error(`API returned duplicate product id ${product.id}.`);
    }
    ids.add(product.id);
  }
  return data.products;
}

async function fetchCategoriesFromApi() {
  const categories = await fetchJson("/products/categories");
  if (!Array.isArray(categories)) {
    throw new Error("Unexpected API response: category list is missing.");
  }
  return categories;
}

async function upsertInBatches(supabase, table, rows, conflictColumn) {
  for (let index = 0; index < rows.length; index += BATCH_SIZE) {
    const batch = rows.slice(index, index + BATCH_SIZE);
    const { error } = await supabase
      .from(table)
      .upsert(batch, { onConflict: conflictColumn });
    if (error) throw error;
    console.log(
      `  ${table}: saved ${Math.min(index + batch.length, rows.length)}/${rows.length}`,
    );
  }
}

async function removeMissingRows(supabase, table, keyColumn, currentKeys) {
  const { data, error } = await supabase.from(table).select(keyColumn);
  if (error) throw error;
  const stale = (data ?? [])
    .map((row) => row[keyColumn])
    .filter((key) => !currentKeys.has(key));
  if (stale.length === 0) return;
  const { error: deleteError } = await supabase
    .from(table)
    .delete()
    .in(keyColumn, stale);
  if (deleteError) throw deleteError;
  console.log(
    `  ${table}: removed ${stale.length} row(s) that are no longer returned by the API`,
  );
}

async function main() {
  if (!SUPABASE_URL) {
    fail("Missing VITE_SUPABASE_URL. Add it to .env.");
  }
  if (!SUPABASE_KEY) {
    fail(
      "Missing SUPABASE_SERVICE_ROLE_KEY in .env.\n" +
        "Add your Supabase secret key from Dashboard -> Project Settings -> API Keys\n" +
        "(the sb_secret_... key, or the legacy service_role key) like this:\n\n" +
        "  SUPABASE_SERVICE_ROLE_KEY=your-secret-key\n\n" +
        "Never prefix this key with VITE_ and never commit it to git.",
    );
  }

  console.log(`Fetching catalog from ${API_BASE_URL} ...`);
  const [rawProducts, rawCategories] = await Promise.all([
    fetchProductsFromApi(),
    fetchCategoriesFromApi(),
  ]);
  console.log(
    `API returned ${rawProducts.length} products and ${rawCategories.length} categories.`,
  );

  const products = rawProducts.map(toProductRow);
  const categories = rawCategories.map(toCategoryRow);

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  console.log("Saving to Supabase ...");
  // Categories first: products.category has a foreign key to categories.slug.
  await upsertInBatches(supabase, "categories", categories, "slug");
  await upsertInBatches(supabase, "products", products, "id");

  await removeMissingRows(
    supabase,
    "products",
    "id",
    new Set(products.map((product) => product.id)),
  );
  await removeMissingRows(
    supabase,
    "categories",
    "slug",
    new Set(categories.map((category) => category.slug)),
  );

  const { count: productCount, error: productCountError } = await supabase
    .from("products")
    .select("*", { count: "exact", head: true });
  if (productCountError) throw productCountError;

  const { count: categoryCount, error: categoryCountError } = await supabase
    .from("categories")
    .select("*", { count: "exact", head: true });
  if (categoryCountError) throw categoryCountError;

  if (
    productCount !== products.length ||
    categoryCount !== categories.length
  ) {
    throw new Error(
      `Row count mismatch after sync: expected ${products.length} products and ` +
        `${categories.length} categories, found ${productCount} and ${categoryCount}.`,
    );
  }

  console.log(
    `Done. Supabase now has ${productCount} products and ${categoryCount} categories.`,
  );
}

main().catch((error) => {
  const message = error?.message || String(error);
  const code = error?.code;

  if (
    code === "42P01" ||
    code === "PGRST205" ||
    /could not find the table|relation .* does not exist|schema cache/i.test(
      message,
    )
  ) {
    fail(
      `Table not found (${message}).\n` +
        "Create the tables first: Supabase Dashboard -> SQL Editor -> run supabase/setup.sql\n" +
        "(or supabase/schema.sql).",
    );
  }

  if (
    code === "42501" ||
    /row-level security|permission denied/i.test(message)
  ) {
    fail(
      `Permission denied (${message}).\n` +
        "Use the Supabase secret/service_role key in SUPABASE_SERVICE_ROLE_KEY (not the publishable/anon key).",
    );
  }

  fail(message);
});
