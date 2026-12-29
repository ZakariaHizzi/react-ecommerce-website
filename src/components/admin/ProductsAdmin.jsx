import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FaBoxOpen,
  FaChevronLeft,
  FaChevronRight,
  FaExclamationTriangle,
  FaLayerGroup,
  FaPlus,
  FaSearch,
  FaSyncAlt,
  FaTimes,
  FaTrashAlt,
} from "react-icons/fa";
import { getCategories } from "../../services/catalog";
import {
  deleteProduct,
  getAdminProducts,
  insertProduct,
} from "../../services/admin";
import { confirmToast } from "./confirmToast";
import { ui } from "./ui";

const PAGE_SIZE = 8;

const EMPTY_FORM = {
  title: "",
  description: "",
  category: "",
  brand: "",
  sku: "",
  price: "",
  discountPercentage: "",
  rating: "",
  stock: "",
  minimumOrderQuantity: "1",
  availabilityStatus: "In Stock",
  weight: "",
  tags: "",
  warrantyInformation: "",
  shippingInformation: "",
  returnPolicy: "",
  width: "",
  height: "",
  depth: "",
  images: "",
};

const AVAILABILITY_OPTIONS = ["In Stock", "Low Stock", "Out of Stock"];

const controlClass =
  "w-full resize-y rounded-[10px] border border-line bg-white px-3.5 py-[11px] font-sans text-sm text-heading transition placeholder:text-[#aaa] focus:border-brand focus:shadow-[0_0_0_3px_rgba(255,135,22,0.14)] focus:outline-none";
const pageBtnClass =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 font-sans text-[12.5px] font-semibold text-heading transition enabled:hover:border-brand enabled:hover:text-brand disabled:cursor-not-allowed disabled:opacity-45";
const sectionClass = "border-t border-[#f1f1f1] py-[18px]";
const sectionTitleClass = "mb-3.5 text-[15px] font-semibold text-heading";
const formGridClass = "grid grid-cols-2 gap-4 max-[750px]:grid-cols-1";
const formGrid3Class = "grid grid-cols-3 gap-4 max-[750px]:grid-cols-1";

function Field({ id, label, required = false, hint, full = false, children }) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-[7px] ${
        full ? "col-span-full" : ""
      }`}
    >
      <label className="text-[13px] font-semibold text-heading" htmlFor={id}>
        {label}
        {required && <span className="text-[#e74c3c]"> *</span>}
      </label>
      {children}
      {hint && (
        <small className="text-xs leading-normal text-muted">{hint}</small>
      )}
    </div>
  );
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Validates the add-product form and builds a products row using the same
 * camelCase field names as the DummyJSON schema. Throws an Error with a
 * user-friendly message when a field is invalid.
 */
export function buildProductPayload(form) {
  const title = String(form.title ?? "").trim();
  const description = String(form.description ?? "").trim();
  const category = String(form.category ?? "").trim();
  const imageUrls = String(form.images ?? "")
    .split(/[\n,]+/)
    .map((url) => url.trim())
    .filter(Boolean);

  if (!title) throw new Error("Product title is required.");
  if (!description) throw new Error("Product description is required.");
  if (!category) throw new Error("Please choose a category.");
  if (imageUrls.length === 0) throw new Error("Add at least one image URL.");

  const invalidImage = imageUrls.find((url) => !/^https?:\/\/\S+$/i.test(url));
  if (invalidImage) {
    throw new Error(
      `Image URLs must start with http:// or https:// (got "${invalidImage.slice(0, 40)}").`,
    );
  }

  if (form.price === "" || form.price === null || form.price === undefined) {
    throw new Error("Price is required.");
  }
  const price = Number(form.price);
  if (!Number.isFinite(price) || price < 0) {
    throw new Error("Price must be a valid number of 0 or more.");
  }

  if (form.stock === "" || form.stock === null || form.stock === undefined) {
    throw new Error("Stock is required.");
  }
  const stock = Number(form.stock);
  if (!Number.isInteger(stock) || stock < 0) {
    throw new Error("Stock must be a whole number of 0 or more.");
  }

  const discount =
    form.discountPercentage === "" || form.discountPercentage == null
      ? 0
      : Number(form.discountPercentage);
  if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
    throw new Error("Discount must be a number between 0 and 100.");
  }

  const rating =
    form.rating === "" || form.rating == null ? 0 : Number(form.rating);
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    throw new Error("Rating must be a number between 0 and 5.");
  }

  const minOrder =
    form.minimumOrderQuantity === "" || form.minimumOrderQuantity == null
      ? 1
      : Number(form.minimumOrderQuantity);
  if (!Number.isInteger(minOrder) || minOrder < 1) {
    throw new Error("Minimum order quantity must be a whole number of 1 or more.");
  }

  const parseOptionalNumber = (value, label) => {
    if (value === "" || value === null || value === undefined) return null;
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error(`${label} must be a number of 0 or more.`);
    }
    return round2(num);
  };

  const weight = parseOptionalNumber(form.weight, "Weight");
  const width = parseOptionalNumber(form.width, "Width") ?? 0;
  const height = parseOptionalNumber(form.height, "Height") ?? 0;
  const depth = parseOptionalNumber(form.depth, "Depth") ?? 0;

  const availabilityStatus = AVAILABILITY_OPTIONS.includes(
    form.availabilityStatus,
  )
    ? form.availabilityStatus
    : "In Stock";

  const now = new Date().toISOString();

  return {
    title,
    description,
    category,
    price: round2(price),
    discountPercentage: round2(discount),
    rating: round2(rating),
    stock,
    tags: String(form.tags ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
    brand: String(form.brand ?? "").trim() || null,
    sku: String(form.sku ?? "").trim() || null,
    weight,
    dimensions: { width, height, depth },
    warrantyInformation: String(form.warrantyInformation ?? "").trim() || null,
    shippingInformation: String(form.shippingInformation ?? "").trim() || null,
    availabilityStatus,
    reviews: [],
    returnPolicy: String(form.returnPolicy ?? "").trim() || null,
    minimumOrderQuantity: minOrder,
    meta: { createdAt: now, updatedAt: now, barcode: "", qrCode: "" },
    images: imageUrls,
    thumbnail: imageUrls[0],
  };
}

export default function ProductsAdmin() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    try {
      const [items, cats] = await Promise.all([
        getAdminProducts(),
        getCategories(),
      ]);
      setProducts(items);
      setCategories(cats);
      setError("");
    } catch (err) {
      console.error("Failed to load products:", err);
      if (!silent) setError(err.message || "Could not load products.");
    } finally {
      if (!silent) setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleFocus = () => loadData({ silent: true });
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [loadData]);

  const stats = useMemo(() => {
    const outOfStock = products.filter(
      (product) =>
        Number(product.stock) <= 0 ||
        product.availabilityStatus === "Out of Stock",
    ).length;
    return {
      total: products.length,
      categories: categories.length,
      outOfStock,
    };
  }, [products, categories]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      if (categoryFilter !== "all" && product.category !== categoryFilter) {
        return false;
      }
      if (!term) return true;

      const haystack = [
        product.title,
        product.description,
        product.brand,
        product.sku,
        product.category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(term);
    });
  }, [products, search, categoryFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const pageItems = filteredProducts.slice(start, start + PAGE_SIZE);

  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((category) => [category.slug, category.name])),
    [categories],
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(EMPTY_FORM);
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    let payload;
    try {
      payload = buildProductPayload(form);
    } catch (err) {
      setFormError(err.message);
      return;
    }

    setSaving(true);
    try {
      const created = await insertProduct(payload);
      setProducts((previous) => [created, ...previous]);
      toast.success(`"${created.title}" was added to the catalog`);
      setForm(EMPTY_FORM);
      setShowForm(false);
      setSearch("");
      setCategoryFilter("all");
      setPage(1);
    } catch (err) {
      console.error("Failed to add product:", err);
      setFormError(err.message || "Failed to add product. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    const confirmed = await confirmToast({
      title: `Delete "${product.title}"?`,
      message: "This removes it from the store permanently.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;

    setDeletingId(product.id);
    try {
      await deleteProduct(product.id);
      setProducts((previous) =>
        previous.filter((item) => item.id !== product.id),
      );
      toast.success(`"${product.title}" was deleted`);
    } catch (err) {
      console.error("Failed to delete product:", err);
      toast.error(err.message || "Failed to delete product. Please try again.");
      loadData({ silent: true });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <div className={`${ui.statGrid} grid-cols-3 max-[750px]:grid-cols-1`}>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconBrand}`}>
            <FaBoxOpen />
          </div>
          <div>
            <span className={ui.statLabel}>Total products</span>
            <strong className={ui.statValue}>{stats.total}</strong>
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconGreen}`}>
            <FaLayerGroup />
          </div>
          <div>
            <span className={ui.statLabel}>Categories</span>
            <strong className={ui.statValue}>{stats.categories}</strong>
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={`${ui.statIcon} ${ui.statIconRed}`}>
            <FaExclamationTriangle />
          </div>
          <div>
            <span className={ui.statLabel}>Out of stock</span>
            <strong className={ui.statValue}>{stats.outOfStock}</strong>
          </div>
        </div>
      </div>

      <div className={ui.toolbar}>
        <div className={ui.search}>
          <FaSearch className={ui.searchIcon} />
          <input
            type="text"
            placeholder="Search by title, brand, SKU..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search products"
            className={ui.searchInput}
          />
        </div>
        <div className={ui.toolbarRight}>
          <select
            className={ui.select}
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Filter products by category"
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
            onClick={() => loadData()}
            disabled={refreshing || loading}
          >
            <FaSyncAlt className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            className={`${ui.btn} ${ui.btnPrimary} ${ui.btnSm}`}
            onClick={() => {
              if (showForm) closeForm();
              else {
                setFormError("");
                setShowForm(true);
              }
            }}
          >
            {showForm ? <FaTimes /> : <FaPlus />}
            {showForm ? "Close form" : "Add Product"}
          </button>
        </div>
      </div>

      {showForm && (
        <form
          className={`${ui.card} mb-[22px] overflow-visible p-6 max-[750px]:px-4 max-[750px]:py-[18px]`}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="mb-[18px] flex items-start justify-between gap-4">
            <div>
              <h2 className="mb-1 text-[22px] text-heading">Add New Product</h2>
              <p className="text-[13.5px] text-muted">
                Fill in the product details. Fields marked * are required.
              </p>
            </div>
            <button
              type="button"
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-white font-sans text-heading transition enabled:hover:border-[#e74c3c] enabled:hover:bg-[#e74c3c] enabled:hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              onClick={closeForm}
              aria-label="Close add product form"
              disabled={saving}
            >
              <FaTimes />
            </button>
          </div>

          {formError && (
            <div
              className="mb-[18px] rounded-[10px] border border-[#e74c3c]/20 bg-[#e74c3c]/10 px-4 py-3"
              role="alert"
            >
              <p className="m-0 text-[13.5px] font-medium text-[#d63a2a]">
                {formError}
              </p>
            </div>
          )}

          <div className={sectionClass}>
            <h3 className={sectionTitleClass}>Basic information</h3>
            <div className={formGridClass}>
              <Field id="pf-title" label="Title" required full>
                <input
                  id="pf-title"
                  name="title"
                  type="text"
                  className={controlClass}
                  value={form.title}
                  onChange={handleChange}
                  placeholder="e.g. Wireless Noise Cancelling Headphones"
                />
              </Field>
              <Field id="pf-description" label="Description" required full>
                <textarea
                  id="pf-description"
                  name="description"
                  rows="3"
                  className={controlClass}
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe the product..."
                />
              </Field>
              <Field id="pf-category" label="Category" required>
                <select
                  id="pf-category"
                  name="category"
                  className={controlClass}
                  value={form.category}
                  onChange={handleChange}
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="pf-brand" label="Brand">
                <input
                  id="pf-brand"
                  name="brand"
                  type="text"
                  className={controlClass}
                  value={form.brand}
                  onChange={handleChange}
                  placeholder="e.g. SoundMax"
                />
              </Field>
              <Field id="pf-sku" label="SKU">
                <input
                  id="pf-sku"
                  name="sku"
                  type="text"
                  className={controlClass}
                  value={form.sku}
                  onChange={handleChange}
                  placeholder="e.g. AUD-HEADSET-001"
                />
              </Field>
              <Field
                id="pf-tags"
                label="Tags"
                hint="Separate tags with commas."
              >
                <input
                  id="pf-tags"
                  name="tags"
                  type="text"
                  className={controlClass}
                  value={form.tags}
                  onChange={handleChange}
                  placeholder="audio, wireless, headphones"
                />
              </Field>
            </div>
          </div>

          <div className={sectionClass}>
            <h3 className={sectionTitleClass}>Pricing &amp; inventory</h3>
            <div className={formGrid3Class}>
              <Field id="pf-price" label="Price ($)" required>
                <input
                  id="pf-price"
                  name="price"
                  type="number"
                  min="0"
                  step="0.01"
                  className={controlClass}
                  value={form.price}
                  onChange={handleChange}
                  placeholder="99.99"
                />
              </Field>
              <Field id="pf-stock" label="Stock" required>
                <input
                  id="pf-stock"
                  name="stock"
                  type="number"
                  min="0"
                  step="1"
                  className={controlClass}
                  value={form.stock}
                  onChange={handleChange}
                  placeholder="25"
                />
              </Field>
              <Field id="pf-discount" label="Discount (%)">
                <input
                  id="pf-discount"
                  name="discountPercentage"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  className={controlClass}
                  value={form.discountPercentage}
                  onChange={handleChange}
                  placeholder="0"
                />
              </Field>
              <Field id="pf-rating" label="Rating (0–5)">
                <input
                  id="pf-rating"
                  name="rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.01"
                  className={controlClass}
                  value={form.rating}
                  onChange={handleChange}
                  placeholder="4.5"
                />
              </Field>
              <Field id="pf-min-order" label="Minimum order quantity">
                <input
                  id="pf-min-order"
                  name="minimumOrderQuantity"
                  type="number"
                  min="1"
                  step="1"
                  className={controlClass}
                  value={form.minimumOrderQuantity}
                  onChange={handleChange}
                  placeholder="1"
                />
              </Field>
              <Field id="pf-availability" label="Availability status">
                <select
                  id="pf-availability"
                  name="availabilityStatus"
                  className={controlClass}
                  value={form.availabilityStatus}
                  onChange={handleChange}
                >
                  {AVAILABILITY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="pf-weight" label="Weight">
                <input
                  id="pf-weight"
                  name="weight"
                  type="number"
                  min="0"
                  step="0.01"
                  className={controlClass}
                  value={form.weight}
                  onChange={handleChange}
                  placeholder="1.5"
                />
              </Field>
            </div>
          </div>

          <div className={sectionClass}>
            <h3 className={sectionTitleClass}>Shipping &amp; policies</h3>
            <div className={formGridClass}>
              <Field id="pf-warranty" label="Warranty information">
                <input
                  id="pf-warranty"
                  name="warrantyInformation"
                  type="text"
                  className={controlClass}
                  value={form.warrantyInformation}
                  onChange={handleChange}
                  placeholder="2 year warranty"
                />
              </Field>
              <Field id="pf-shipping" label="Shipping information">
                <input
                  id="pf-shipping"
                  name="shippingInformation"
                  type="text"
                  className={controlClass}
                  value={form.shippingInformation}
                  onChange={handleChange}
                  placeholder="Ships in 2-3 business days"
                />
              </Field>
              <Field id="pf-return-policy" label="Return policy" full>
                <input
                  id="pf-return-policy"
                  name="returnPolicy"
                  type="text"
                  className={controlClass}
                  value={form.returnPolicy}
                  onChange={handleChange}
                  placeholder="30 days return policy"
                />
              </Field>
            </div>
          </div>

          <div className={sectionClass}>
            <h3 className={sectionTitleClass}>Dimensions</h3>
            <div className={formGrid3Class}>
              <Field id="pf-width" label="Width">
                <input
                  id="pf-width"
                  name="width"
                  type="number"
                  min="0"
                  step="0.01"
                  className={controlClass}
                  value={form.width}
                  onChange={handleChange}
                  placeholder="0"
                />
              </Field>
              <Field id="pf-height" label="Height">
                <input
                  id="pf-height"
                  name="height"
                  type="number"
                  min="0"
                  step="0.01"
                  className={controlClass}
                  value={form.height}
                  onChange={handleChange}
                  placeholder="0"
                />
              </Field>
              <Field id="pf-depth" label="Depth">
                <input
                  id="pf-depth"
                  name="depth"
                  type="number"
                  min="0"
                  step="0.01"
                  className={controlClass}
                  value={form.depth}
                  onChange={handleChange}
                  placeholder="0"
                />
              </Field>
            </div>
          </div>

          <div className={sectionClass}>
            <h3 className={sectionTitleClass}>Images</h3>
            <div className={formGridClass}>
              <Field
                id="pf-images"
                label="Image URLs"
                required
                full
                hint="One URL per line (or comma separated). The first image is used as the thumbnail."
              >
                <textarea
                  id="pf-images"
                  name="images"
                  rows="3"
                  className={controlClass}
                  value={form.images}
                  onChange={handleChange}
                  placeholder={
                    "https://example.com/image-1.jpg\nhttps://example.com/image-2.jpg"
                  }
                />
              </Field>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#f1f1f1] pt-[18px]">
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost} ${ui.btnMd}`}
              onClick={closeForm}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`${ui.btn} ${ui.btnPrimary} ${ui.btnMd}`}
              disabled={saving}
            >
              {saving ? (
                <>
                  <span className={`${ui.spinner} ${ui.spinnerSm}`} />
                  Saving...
                </>
              ) : (
                <>
                  <FaPlus /> Add Product
                </>
              )}
            </button>
          </div>
        </form>
      )}

      <div className={ui.card}>
        {error && (
          <div className={ui.errorBar}>
            <p className={ui.errorText}>{error}</p>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
              onClick={() => loadData()}
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className={ui.stateBox}>
            <span className={ui.spinner} />
            <p className={ui.stateText}>Loading products...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className={ui.stateBox}>
            <FaBoxOpen className={ui.stateIcon} />
            <h3 className={ui.stateTitle}>No products found</h3>
            <p className={ui.stateText}>
              {products.length === 0
                ? "Add your first product to get started."
                : "Try a different search or category filter."}
            </p>
          </div>
        ) : (
          <>
            <div className={ui.tableWrap}>
              <table className={`${ui.table} min-w-[860px]`}>
                <thead className="max-[750px]:hidden">
                  <tr>
                    <th className={ui.th}>Product</th>
                    <th className={ui.th}>Category</th>
                    <th className={ui.th}>Price</th>
                    <th className={ui.th}>Stock</th>
                    <th className={ui.th}>Rating</th>
                    <th className={ui.th}>ID</th>
                    <th className={ui.th}>Action</th>
                  </tr>
                </thead>
                <tbody className="max-[750px]:block max-[750px]:w-full">
                  {pageItems.map((product) => {
                    const image = product.thumbnail || product.images?.[0];
                    const categoryName =
                      categoryNameBySlug.get(product.category) ||
                      product.category;
                    const busy = deletingId === product.id;
                    const stock = Number(product.stock) || 0;
                    const stockClass =
                      stock <= 0
                        ? "bg-[#e74c3c]/10 text-[#d63a2a]"
                        : stock <= 5
                          ? "bg-[#f1c40f]/20 text-[#a87f00]"
                          : "bg-[#00c853]/10 text-[#008a3a]";

                    return (
                      <tr key={product.id} className={ui.tr}>
                        <td data-label="Product" className={ui.tdRow}>
                          <div className="flex min-w-[220px] items-center gap-3 max-[750px]:min-w-0">
                            {image ? (
                              <img
                                className="size-12 shrink-0 rounded-[10px] border border-[#eee] bg-[#f5f5f5] object-cover"
                                src={image}
                                alt=""
                                loading="lazy"
                              />
                            ) : (
                              <div className="flex size-12 shrink-0 items-center justify-center rounded-[10px] border border-[#eee] bg-[#f5f5f5] text-[#bbb]">
                                <FaBoxOpen />
                              </div>
                            )}
                            <div className="flex min-w-0 flex-col gap-[3px]">
                              <strong className="line-clamp-2 font-display text-sm text-heading">
                                {product.title}
                              </strong>
                              <span className="truncate text-xs text-muted">
                                {product.brand || "No brand"}
                                {product.sku ? ` · ${product.sku}` : ""}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Category" className={ui.tdRow}>
                          <span className="inline-block whitespace-nowrap rounded-full bg-[#f5f5f5] px-2.5 py-1 text-xs font-medium text-[#555]">
                            {categoryName}
                          </span>
                        </td>
                        <td data-label="Price" className={ui.tdRow}>
                          <span className="whitespace-nowrap font-display font-bold text-heading">
                            ${Number(product.price).toFixed(2)}
                          </span>
                          {Number(product.discountPercentage) > 0 && (
                            <span className="ml-1.5 inline-block whitespace-nowrap text-[11px] font-bold text-[#00a344]">
                              -{Number(product.discountPercentage)}%
                            </span>
                          )}
                        </td>
                        <td data-label="Stock" className={ui.tdRow}>
                          <span
                            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${stockClass}`}
                          >
                            {stock} in stock
                          </span>
                        </td>
                        <td data-label="Rating" className={ui.tdRow}>
                          <span className="whitespace-nowrap text-[13px] font-semibold text-[#d99a00]">
                            ★ {Number(product.rating || 0).toFixed(1)}
                          </span>
                        </td>
                        <td data-label="ID" className={ui.tdRow}>
                          <span className="whitespace-nowrap text-[12.5px] text-muted">
                            #{product.id}
                          </span>
                        </td>
                        <td data-label="Action" className={ui.tdRow}>
                          <button
                            type="button"
                            className={`${ui.actionBtn} ${ui.actionDanger}`}
                            disabled={busy || deletingId !== null}
                            onClick={() => handleDelete(product)}
                          >
                            {busy ? (
                              <>
                                <span
                                  className={`${ui.spinner} ${ui.spinnerSm}`}
                                />
                                Deleting...
                              </>
                            ) : (
                              <>
                                <FaTrashAlt /> Delete
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f1f1] px-5 py-3.5">
              <span className="text-[12.5px] text-muted">
                Showing {start + 1}–
                {Math.min(start + PAGE_SIZE, filteredProducts.length)} of{" "}
                {filteredProducts.length} products
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={pageBtnClass}
                  onClick={() => setPage(Math.max(1, safePage - 1))}
                  disabled={safePage <= 1}
                >
                  <FaChevronLeft /> Prev
                </button>
                <span className="whitespace-nowrap text-[12.5px] text-muted">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className={pageBtnClass}
                  onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                  disabled={safePage >= totalPages}
                >
                  Next <FaChevronRight />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <p className={ui.hint}>
        New products appear on the storefront immediately. Product ids are
        generated automatically.
      </p>
    </>
  );
}
