import { supabase } from "../supabaseClient";

const PRODUCT_TABLE = "products";
const CATEGORY_TABLE = "categories";

// Categories highlighted on the Home page, product filters and footer.
// The records (name, etc.) come from the Supabase `categories` table.
export const FEATURED_CATEGORY_SLUGS = [
  "laptops",
  "mens-shirts",
  "mens-shoes",
  "mens-watches",
  "mobile-accessories",
  "smartphones",
  "sunglasses",
  "tablets",
];

let categoriesPromise = null;

export function getCategories() {
  if (!categoriesPromise) {
    categoriesPromise = supabase
      .from(CATEGORY_TABLE)
      .select("slug, name")
      .order("name", { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          categoriesPromise = null;
          throw error;
        }
        return data ?? [];
      });
  }
  return categoriesPromise;
}

export async function getFeaturedCategories() {
  const allCategories = await getCategories();
  const bySlug = new Map(allCategories.map((category) => [category.slug, category]));
  return FEATURED_CATEGORY_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean);
}

export async function getCategoryBySlug(slug) {
  const { data, error } = await supabase
    .from(CATEGORY_TABLE)
    .select("slug, name")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getFeaturedCategoriesWithImages() {
  const categories = await getFeaturedCategories();
  if (categories.length === 0) return [];

  const { data, error } = await supabase
    .from(PRODUCT_TABLE)
    .select("category, images, thumbnail")
    .in(
      "category",
      categories.map((category) => category.slug),
    )
    .order("id", { ascending: true });

  if (error) throw error;

  const imageByCategory = new Map();
  for (const product of data ?? []) {
    if (!imageByCategory.has(product.category)) {
      imageByCategory.set(
        product.category,
        product.images?.[0] ?? product.thumbnail ?? null,
      );
    }
  }

  return categories.map((category) => ({
    ...category,
    image: imageByCategory.get(category.slug) ?? null,
  }));
}

export async function getProducts() {
  const { data, error } = await supabase
    .from(PRODUCT_TABLE)
    .select("*")
    .order("id", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getProductsByCategory(category) {
  const { data, error } = await supabase
    .from(PRODUCT_TABLE)
    .select("*")
    .eq("category", category)
    .order("id", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getProductById(id) {
  const { data, error } = await supabase
    .from(PRODUCT_TABLE)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getBestSellers(limit = 8) {
  const { data, error } = await supabase
    .from(PRODUCT_TABLE)
    .select("*")
    .order("rating", { ascending: false })
    .order("id", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function searchProducts(term, limit = 6) {
  // Remove characters that PostgREST treats specially inside .or() filters.
  const safeTerm = String(term ?? "")
    .replace(/[%_,()"\\]/g, " ")
    .trim();

  if (!safeTerm) return [];

  const pattern = `%${safeTerm}%`;
  const { data, error } = await supabase
    .from(PRODUCT_TABLE)
    .select("*")
    .or(
      `title.ilike.${pattern},description.ilike.${pattern},category.ilike.${pattern},brand.ilike.${pattern}`,
    )
    .order("id", { ascending: true })
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}
