import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { HttpError } from "../_shared/errors.ts";
import { getStripe, StripeConfigError } from "../_shared/stripe.ts";
import { getAdminClient, requireUser } from "../_shared/supabase.ts";

const SESSION_ID_PATTERN = /^cs_(test|live)_[A-Za-z0-9]+$/;

function paymentIntentId(session: any): string | null {
  if (typeof session?.payment_intent === "string") return session.payment_intent;
  if (session?.payment_intent && typeof session.payment_intent.id === "string") {
    return session.payment_intent.id;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    const supabaseAdmin = getAdminClient();
    const user = await requireUser(req, supabaseAdmin);
    const body = await req.json().catch(() => null);
    const sessionId =
      typeof body?.sessionId === "string" ? body.sessionId.trim() : "";

    if (!sessionId || !SESSION_ID_PATTERN.test(sessionId)) {
      throw new HttpError(400, "Missing or invalid checkout session id.");
    }

    const stripe = getStripe();
    let session: any;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch (stripeError: any) {
      if (stripeError?.code === "resource_missing" || stripeError?.statusCode === 404) {
        throw new HttpError(404, "Checkout session not found.");
      }
      throw stripeError;
    }

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, user_id, status, payment_status, stripe_session_id, total")
      .eq("stripe_session_id", sessionId)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!order || order.user_id !== user.id) {
      throw new HttpError(404, "Order not found for this checkout session.");
    }

    if (order.payment_status === "refunded") {
      return jsonResponse({
        orderId: Number(order.id),
        paymentStatus: "refunded",
        orderStatus: order.status,
        sessionStatus: session.status,
      });
    }

    if (
      session.payment_status === "paid" ||
      session.payment_status === "no_payment_required"
    ) {
      let nextPaymentStatus = order.payment_status;

      if (order.payment_status !== "paid") {
        const { data: updated, error: updateError } = await supabaseAdmin
          .from("orders")
          .update({
            payment_status: "paid",
            stripe_payment_intent_id: paymentIntentId(session),
            paid_at: new Date().toISOString(),
          })
          .eq("id", order.id)
          .in("payment_status", ["unpaid", "failed"])
          .select("payment_status, status")
          .maybeSingle();

        if (updateError) throw updateError;

        if (updated) {
          nextPaymentStatus = updated.payment_status;
        } else {
          // Another request (for example the Stripe webhook) may have marked
          // it paid between our read and update. Re-read the final state.
          const { data: latest, error: latestError } = await supabaseAdmin
            .from("orders")
            .select("payment_status, status")
            .eq("id", order.id)
            .maybeSingle();
          if (latestError) throw latestError;
          nextPaymentStatus = latest?.payment_status ?? "paid";
        }
      }

      return jsonResponse({
        orderId: Number(order.id),
        paymentStatus: nextPaymentStatus,
        orderStatus: order.status,
        sessionStatus: session.status,
      });
    }

    if (session.status === "expired") {
      const { error: expireError } = await supabaseAdmin
        .from("orders")
        .update({ payment_status: "failed" })
        .eq("id", order.id)
        .eq("payment_status", "unpaid");
      if (expireError) throw expireError;

      return jsonResponse({
        orderId: Number(order.id),
        paymentStatus: "failed",
        orderStatus: order.status,
        sessionStatus: session.status,
      });
    }

    // The session is still open or the payment is processing asynchronously.
    return jsonResponse({
      orderId: Number(order.id),
      paymentStatus: order.payment_status,
      orderStatus: order.status,
      sessionStatus: session.status,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse({ error: error.message }, error.status);
    }
    if (error instanceof StripeConfigError) {
      console.error("Stripe configuration error:", error.message);
      return jsonResponse({ error: error.message }, 503);
    }
    console.error("Unexpected verify-checkout-session error:", error);
    return jsonResponse(
      { error: "Could not verify your payment right now. Please try again." },
      500,
    );
  }
});
