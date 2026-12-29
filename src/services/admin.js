import { supabase } from "../supabaseClient";

const PROFILE_COLUMNS =
  "id, email, first_name, last_name, role, created_at, updated_at";

export async function getAllProfiles() {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function setUserRole(userId, role) {
  const { data, error } = await supabase.rpc("set_user_role", {
    p_user_id: userId,
    p_role: role,
  });
  if (error) {
    const message = error.message || "";
    if (/Only admins can change user roles/i.test(message)) {
      throw new Error("Only admins can change user roles.");
    }
    if (/cannot change your own role/i.test(message)) {
      throw new Error("You cannot change your own role.");
    }
    if (/Invalid role/i.test(message)) {
      throw new Error("Invalid role. Allowed roles are user and admin.");
    }
    if (/User profile not found/i.test(message)) {
      throw new Error("User profile not found.");
    }
    if (/permission denied/i.test(message)) {
      throw new Error("You do not have permission to change user roles.");
    }
    throw error;
  }
  return Array.isArray(data) ? data[0] : data;
}

export async function getAdminProducts() {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("id", { ascending: false });
  if (error) throw new Error(error.message || "Failed to load products.");
  return data ?? [];
}

export async function insertProduct(product) {
  const { data, error } = await supabase
    .from("products")
    .insert(product)
    .select("*")
    .single();

  if (error) {
    const message = error.message || "";
    if (error.code === "23505" && /sku/i.test(message)) {
      throw new Error("A product with this SKU already exists. Use a different SKU.");
    }
    if (error.code === "23505") {
      throw new Error("A product with these details already exists.");
    }
    if (error.code === "42501") {
      throw new Error("Only admins can add products.");
    }
    if (error.code === "23502") {
      throw new Error("Please fill in all required product fields.");
    }
    if (error.code === "23503") {
      throw new Error(
        "The selected category no longer exists. Please choose another category.",
      );
    }
    throw new Error(message || "Failed to add product. Please try again.");
  }

  return data;
}

export async function deleteProduct(id) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    if (error.code === "42501") {
      throw new Error("Only admins can delete products.");
    }
    throw new Error(error.message || "Failed to delete product.");
  }
}

export async function getAllOrders() {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    if (error.code === "42501") {
      throw new Error("Only admins can view customer orders.");
    }
    throw new Error(error.message || "Failed to load orders.");
  }
  return data ?? [];
}

export async function setOrderStatus(orderId, status) {
  const { data, error } = await supabase.rpc("set_order_status", {
    p_order_id: orderId,
    p_status: status,
  });
  if (error) {
    const message = error.message || "";
    if (/Only admins can update order status/i.test(message)) {
      throw new Error("Only admins can update order status.");
    }
    if (/Invalid order status/i.test(message)) {
      throw new Error("Invalid order status.");
    }
    if (/Order not found/i.test(message)) {
      throw new Error("Order not found. It may have been removed.");
    }
    if (/permission denied/i.test(message)) {
      throw new Error("You do not have permission to update orders.");
    }
    throw new Error(message || "Failed to update order status.");
  }
  return Array.isArray(data) ? data[0] : data;
}
