import { supabase } from "../supabaseClient";

// Card orders are created inside the create-checkout-session Edge Function.
// Direct orders from the browser are only Cash on Delivery (or legacy PayPal).
const DIRECT_PAYMENT_METHODS = ["cod", "paypal"];

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function normalizeCustomer(customer) {
  return {
    firstName: String(customer?.firstName || "").trim(),
    lastName: String(customer?.lastName || "").trim(),
    email: String(customer?.email || "").trim(),
    phone: String(customer?.phone || "").trim(),
    address: String(customer?.address || "").trim(),
    city: String(customer?.city || "").trim(),
    state: String(customer?.state || "").trim(),
    zipCode: String(customer?.zipCode || "").trim(),
  };
}

function requireCustomer(customer) {
  const normalized = normalizeCustomer(customer);
  if (
    !normalized.firstName ||
    !normalized.lastName ||
    !normalized.email ||
    !normalized.phone ||
    !normalized.address ||
    !normalized.city ||
    !normalized.state ||
    !normalized.zipCode
  ) {
    throw new Error("Please complete all shipping information fields.");
  }
  return normalized;
}

async function invokeFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });

  if (error) {
    if (error.name === "FunctionsFetchError") {
      throw new Error(
        "Could not reach the payment service. Check your connection and try again.",
      );
    }
    if (error.name === "FunctionsRelayError") {
      throw new Error(
        "The payment service is temporarily unavailable. Please try again.",
      );
    }

    let message = error.message || "Payment request failed.";
    try {
      if (error.context && typeof error.context.json === "function") {
        const payload = await error.context.json();
        if (payload?.error) {
          message = payload.error;
        } else if (payload?.message) {
          message = payload.message;
        }
      }
    } catch {
      // Keep the fallback message when the response body is not JSON.
    }

    if (/non-2xx status code/i.test(message)) {
      message = "The payment service is unavailable. Please try again.";
    }
    if (/invalid jwt|jwt expired|unauthorized/i.test(message)) {
      message = "Your session expired. Please sign in again.";
    }
    throw new Error(message);
  }

  return data;
}

export function buildOrderItems(cartItems) {
  return (cartItems ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    price: Number(item.price) || 0,
    quantity: Number(item.quantity) || 1,
    image: item.thumbnail || item.images?.[0] || null,
    category: item.category || null,
  }));
}

export async function createOrder({
  user,
  customer,
  paymentMethod,
  items,
  subtotal,
  shipping,
  tax,
  total,
}) {
  if (!user?.id) {
    throw new Error("Please sign in to place your order.");
  }
  if (!items?.length) {
    throw new Error("Your cart is empty.");
  }
  if (!DIRECT_PAYMENT_METHODS.includes(paymentMethod)) {
    throw new Error("Please choose a valid payment method.");
  }

  const customerInfo = requireCustomer(customer);

  const payload = {
    user_id: user.id,
    customer_name: `${customerInfo.firstName} ${customerInfo.lastName}`.trim(),
    email: customerInfo.email,
    phone: customerInfo.phone,
    address: customerInfo.address,
    city: customerInfo.city,
    state: customerInfo.state,
    zip_code: customerInfo.zipCode,
    payment_method: paymentMethod,
    payment_status: "unpaid",
    items: buildOrderItems(items),
    subtotal: round2(subtotal),
    shipping: round2(shipping),
    tax: round2(tax),
    total: round2(total),
    // Always start as pending; only admins can confirm or reject an order.
    status: "pending",
  };

  const { data, error } = await supabase
    .from("orders")
    .insert(payload)
    .select("id, status, payment_status, created_at")
    .single();

  if (error) {
    if (error.code === "42501") {
      throw new Error(
        "You don't have permission to place this order. Please sign in again.",
      );
    }
    if (error.code === "23503") {
      throw new Error(
        "Your profile is not ready yet. Please refresh the page and try again.",
      );
    }
    throw new Error(
      error.message || "Could not place your order. Please try again.",
    );
  }

  return data;
}

// Creates a pending card order inside Supabase and returns a Stripe Hosted
// Checkout URL. The server recalculates prices and totals from the products
// table, so the browser cannot tamper with the amount charged.
export async function startStripeCheckout({ user, customer, items }) {
  if (!user?.id) {
    throw new Error("Please sign in to place your order.");
  }
  if (!items?.length) {
    throw new Error("Your cart is empty.");
  }
  const customerInfo = requireCustomer(customer);

  const returnUrl = `${window.location.origin}${window.location.pathname}`;
  const data = await invokeFunction("create-checkout-session", {
    items: items.map((item) => ({
      id: item.id,
      quantity: Number(item.quantity) || 1,
    })),
    customer: customerInfo,
    returnUrl,
  });

  if (!data?.url || !/^https:\/\//i.test(data.url)) {
    throw new Error(
      "Stripe did not return a secure checkout link. Please try again.",
    );
  }

  return data;
}

// Called when Stripe redirects back to /checkout?session_id=... to confirm the
// payment immediately (the Stripe webhook also updates the order in the
// background, so this works even if the webhook is delayed).
export async function verifyStripeCheckout(sessionId) {
  const id = String(sessionId || "").trim();
  if (!id) {
    throw new Error("Missing Stripe checkout session id.");
  }
  return invokeFunction("verify-checkout-session", { sessionId: id });
}
