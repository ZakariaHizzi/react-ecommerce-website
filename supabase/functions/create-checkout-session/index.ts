import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { HttpError } from "../_shared/errors.ts";
import { getStripe, StripeConfigError } from "../_shared/stripe.ts";
import { getAdminClient, requireUser } from "../_shared/supabase.ts";

const CURRENCY = "usd";
const FREE_SHIPPING_THRESHOLD_CENTS = 10_000; // subtotal > $100 ships free
const SHIPPING_CENTS = 1_500; // $15
const TAX_RATE = 0.08; // 8%
const MAX_QUANTITY_PER_PRODUCT = 99;
const MAX_CART_LINES = 50;

type CartItemInput = { id: number; quantity: number };
type CustomerInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
};
type ProductRow = {
  id: number | string;
  title: string;
  price: number | string;
  thumbnail: string | null;
  images: string[] | null;
  category: string | null;
};

function parseItems(rawItems: unknown): CartItemInput[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new HttpError(400, "Your cart is empty.");
  }
  if (rawItems.length > MAX_CART_LINES) {
    throw new HttpError(400, "Your cart has too many different products.");
  }

  const merged = new Map<number, number>();
  for (const raw of rawItems) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const id = Number(item.id);
    const quantity = Number(item.quantity ?? 1);

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new HttpError(400, "Your cart contains an invalid product.");
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new HttpError(400, "Product quantity must be at least 1.");
    }

    const nextQuantity = (merged.get(id) ?? 0) + quantity;
    if (nextQuantity > MAX_QUANTITY_PER_PRODUCT) {
      throw new HttpError(
        400,
        `You can order at most ${MAX_QUANTITY_PER_PRODUCT} units of one product.`,
      );
    }
    merged.set(id, nextQuantity);
  }

  return [...merged.entries()].map(([id, quantity]) => ({ id, quantity }));
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function parseCustomer(raw: unknown): CustomerInput {
  const source = (raw ?? {}) as Record<string, unknown>;
  const customer: CustomerInput = {
    firstName: readText(source.firstName),
    lastName: readText(source.lastName),
    email: readText(source.email).toLowerCase(),
    phone: readText(source.phone),
    address: readText(source.address),
    city: readText(source.city),
    state: readText(source.state),
    zipCode: readText(source.zipCode),
  };

  if (Object.values(customer).some((value) => !value)) {
    throw new HttpError(400, "Please complete all shipping information fields.");
  }
  if (customer.email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    throw new HttpError(400, "Please enter a valid email address.");
  }
  if (Object.values(customer).some((value) => value.length > 500)) {
    throw new HttpError(400, "One of the shipping information fields is too long.");
  }

  return customer;
}

function resolveBaseUrl(req: Request, rawReturnUrl: unknown): string {
  const originHeader = req.headers.get("Origin") ?? req.headers.get("origin");
  const configuredAppUrl = (Deno.env.get("APP_URL") ?? "").trim();
  const allowedAppUrls = configuredAppUrl
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const normalizedPathname = (pathname: string) => {
    let result = pathname;
    if (result.endsWith("/index.html")) {
      result = result.slice(0, -"index.html".length);
    }
    if (!result.endsWith("/")) result += "/";
    return result;
  };

  if (typeof rawReturnUrl === "string" && rawReturnUrl.trim()) {
    let returnUrl: URL;
    try {
      returnUrl = new URL(rawReturnUrl);
    } catch {
      throw new HttpError(400, "Invalid return URL.");
    }
    if (returnUrl.protocol !== "http:" && returnUrl.protocol !== "https:") {
      throw new HttpError(400, "Invalid return URL.");
    }

    if (originHeader) {
      let originUrl: URL | null = null;
      try {
        originUrl = new URL(originHeader);
      } catch {
        originUrl = null;
      }
      if (originUrl && returnUrl.origin !== originUrl.origin) {
        throw new HttpError(400, "Invalid return URL origin.");
      }
    } else if (allowedAppUrls.length > 0) {
      const isAllowed = allowedAppUrls.some((allowed) => {
        try {
          return new URL(allowed).origin === returnUrl.origin;
        } catch {
          return false;
        }
      });
      if (!isAllowed) {
        throw new HttpError(400, "Return URL is not an allowed app URL.");
      }
    }

    return `${returnUrl.origin}${normalizedPathname(returnUrl.pathname)}`;
  }

  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      if (originUrl.protocol === "http:" || originUrl.protocol === "https:") {
        return `${originUrl.origin}/`;
      }
    } catch {
      // Fall through to the configured app URL.
    }
  }

  if (allowedAppUrls.length > 0) {
    try {
      const configured = new URL(allowedAppUrls[0]);
      if (configured.protocol === "http:" || configured.protocol === "https:") {
        return `${configured.origin}${normalizedPathname(configured.pathname)}`;
      }
    } catch {
      // Fall through to the error below.
    }
  }

  throw new HttpError(400, "Could not determine where to return after payment.");
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const supabaseAdmin = getAdminClient();
  let insertedOrderId: number | null = null;

  try {
    const user = await requireUser(req, supabaseAdmin);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      throw new HttpError(400, "Invalid request body.");
    }

    const items = parseItems(body.items);
    const customer = parseCustomer(body.customer);
    const baseUrl = resolveBaseUrl(req, body.returnUrl);

    // Fail before creating an order if Stripe is not configured yet.
    const stripe = getStripe();

    const productIds = items.map((item) => item.id);
    const { data: productRows, error: productsError } = await supabaseAdmin
      .from("products")
      .select("id, title, price, thumbnail, images, category")
      .in("id", productIds);
    if (productsError) throw productsError;

    const productsById = new Map<number, ProductRow>();
    for (const product of (productRows ?? []) as ProductRow[]) {
      productsById.set(Number(product.id), product);
    }

    const snapshots = items.map((item) => {
      const product = productsById.get(item.id);
      if (!product) {
        throw new HttpError(
          400,
          "One or more products in your cart are no longer available. Please refresh your cart.",
        );
      }
      const unitAmount = Math.round(Number(product.price) * 100);
      if (!Number.isFinite(unitAmount) || unitAmount <= 0) {
        throw new HttpError(
          400,
          `"${product.title}" does not have a valid price. Please remove it from your cart.`,
        );
      }
      return {
        id: Number(product.id),
        title: product.title,
        price: unitAmount / 100,
        quantity: item.quantity,
        image: product.thumbnail || product.images?.[0] || null,
        category: product.category || null,
        unitAmount,
      };
    });

    const subtotalCents = snapshots.reduce(
      (sum, item) => sum + item.unitAmount * item.quantity,
      0,
    );
    const shippingCents =
      subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_CENTS;
    const taxCents = Math.round(subtotalCents * TAX_RATE);
    const totalCents = subtotalCents + shippingCents + taxCents;

    const orderItems = snapshots.map(({ unitAmount: _unitAmount, ...item }) => item);

    const { data: order, error: insertError } = await supabaseAdmin
      .from("orders")
      .insert({
        user_id: user.id,
        customer_name: `${customer.firstName} ${customer.lastName}`.trim(),
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        city: customer.city,
        state: customer.state,
        zip_code: customer.zipCode,
        payment_method: "card",
        payment_status: "unpaid",
        items: orderItems,
        subtotal: subtotalCents / 100,
        shipping: shippingCents / 100,
        tax: taxCents / 100,
        total: totalCents / 100,
        status: "pending",
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("Failed to create order:", insertError);
      if (insertError.code === "23503") {
        throw new HttpError(
          409,
          "Your profile is not ready yet. Please refresh the page and try again.",
        );
      }
      throw new HttpError(500, "Could not create your order. Please try again.");
    }
    insertedOrderId = Number(order.id);

    const lineItems: any[] = snapshots.map((item) => {
      const productData: Record<string, unknown> = {
        name: item.title.slice(0, 250),
      };
      if (item.image && /^https?:\/\//i.test(item.image)) {
        productData.images = [item.image];
      }
      return {
        quantity: item.quantity,
        price_data: {
          currency: CURRENCY,
          unit_amount: item.unitAmount,
          product_data: productData,
        },
      };
    });

    if (shippingCents > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: shippingCents,
          product_data: { name: "Shipping" },
        },
      });
    }
    if (taxCents > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: taxCents,
          product_data: { name: "Estimated sales tax (8%)" },
        },
      });
    }

    let session;
    try {
      session = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          customer_email: customer.email,
          client_reference_id: String(insertedOrderId),
          line_items: lineItems,
          success_url: `${baseUrl}?session_id={CHECKOUT_SESSION_ID}#/checkout`,
          cancel_url: `${baseUrl}?canceled=1&order_id=${insertedOrderId}#/checkout`,
          metadata: {
            order_id: String(insertedOrderId),
            user_id: user.id,
          },
          payment_intent_data: {
            metadata: {
              order_id: String(insertedOrderId),
              user_id: user.id,
            },
          },
        },
        { idempotencyKey: `checkout-order-${insertedOrderId}` },
      );
    } catch (stripeError) {
      console.error("Stripe checkout session creation failed:", stripeError);
      await supabaseAdmin.from("orders").delete().eq("id", insertedOrderId);
      insertedOrderId = null;
      throw new HttpError(
        502,
        `Stripe could not start the checkout: ${errorMessage(stripeError)}`,
      );
    }

    if (!session.url || !session.id) {
      await supabaseAdmin.from("orders").delete().eq("id", insertedOrderId);
      insertedOrderId = null;
      throw new HttpError(502, "Stripe did not return a checkout link. Please try again.");
    }

    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update({ stripe_session_id: session.id })
      .eq("id", insertedOrderId);

    if (updateError) {
      console.error("Failed to attach Stripe session to order:", updateError);
      try {
        await stripe.checkout.sessions.expire(session.id);
      } catch (expireError) {
        console.error("Failed to expire orphaned Stripe session:", expireError);
      }
      await supabaseAdmin.from("orders").delete().eq("id", insertedOrderId);
      insertedOrderId = null;
      throw new HttpError(500, "Could not prepare your payment. Please try again.");
    }

    return jsonResponse({
      orderId: insertedOrderId,
      sessionId: session.id,
      url: session.url,
    });
  } catch (error) {
    if (insertedOrderId && error instanceof StripeConfigError) {
      await supabaseAdmin.from("orders").delete().eq("id", insertedOrderId);
    }

    if (error instanceof HttpError) {
      return jsonResponse({ error: error.message }, error.status);
    }
    if (error instanceof StripeConfigError) {
      console.error("Stripe configuration error:", error.message);
      return jsonResponse({ error: error.message }, 503);
    }

    console.error("Unexpected create-checkout-session error:", error);
    return jsonResponse(
      { error: "Could not start Stripe Checkout. Please try again." },
      500,
    );
  }
});
