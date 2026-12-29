import { supabase } from "../supabaseClient";

const PROFILE_COLUMNS =
  "id, email, first_name, last_name, role, created_at, updated_at";

const ORDER_COLUMNS =
  "id, status, payment_status, payment_method, items, subtotal, shipping, tax, total, customer_name, email, phone, address, city, state, zip_code, created_at, updated_at, paid_at";

function cleanName(value) {
  return String(value || "").trim();
}

export async function updateMyProfile(userId, { firstName, lastName }) {
  if (!userId) {
    throw new Error("Please sign in to update your profile.");
  }

  const first = cleanName(firstName);
  const last = cleanName(lastName);

  if (!first) {
    throw new Error("First name is required.");
  }
  if (first.length > 60 || last.length > 60) {
    throw new Error("Names must be 60 characters or fewer.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ first_name: first, last_name: last })
    .eq("id", userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    if (error.code === "42501") {
      throw new Error(
        "Profile editing is not enabled on the server yet. Please run supabase/profile-features.sql in Supabase.",
      );
    }
    throw new Error(error.message || "Could not update your profile.");
  }

  // Keep Auth metadata in sync so places that only read user_metadata (for
  // example the checkout prefilled fields) use the same name.
  const { error: metadataError } = await supabase.auth.updateUser({
    data: { first_name: first, last_name: last },
  });
  if (metadataError) {
    console.error("Failed to sync profile name to auth metadata:", metadataError);
  }

  return data;
}

export async function getMyOrders(userId) {
  if (!userId) {
    throw new Error("Please sign in to view your orders.");
  }

  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    if (error.code === "42501") {
      throw new Error(
        "You do not have permission to view these orders. Please sign in again.",
      );
    }
    throw new Error(error.message || "Could not load your orders.");
  }

  return data ?? [];
}
