import Stripe from "npm:stripe@23.4.0";
import { jsonResponse } from "../_shared/cors.ts";
import { getStripe, StripeConfigError } from "../_shared/stripe.ts";
import { getAdminClient, parseOrderId } from "../_shared/supabase.ts";

function paymentIntentId(session: any): string | null {
  if (typeof session?.payment_intent === "string") return session.payment_intent;
  if (session?.payment_intent && typeof session.payment_intent.id === "string") {
    return session.payment_intent.id;
  }
  return null;
}

async function findOrderForSession(supabaseAdmin: any, session: any) {
  const sessionId = typeof session?.id === "string" ? session.id : "";
  if (!sessionId) return null;

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, payment_status")
    .eq("stripe_session_id", sessionId)
    .maybeSingle();
  if (error) throw error;
  if (!order) return null;

  const metadataOrderId = parseOrderId(session?.metadata?.order_id);
  if (metadataOrderId && Number(order.id) !== metadataOrderId) {
    console.error(
      `Stripe webhook order mismatch: session ${sessionId} metadata order ${metadataOrderId} vs stored order ${order.id}`,
    );
    return null;
  }
  return order;
}

async function markOrderPaid(supabaseAdmin: any, session: any) {
  const order = await findOrderForSession(supabaseAdmin, session);
  if (!order) {
    console.warn("Stripe webhook: no matching order found for session", session?.id);
    return;
  }
  if (order.payment_status === "paid" || order.payment_status === "refunded") {
    return;
  }

  const { error } = await supabaseAdmin
    .from("orders")
    .update({
      payment_status: "paid",
      stripe_payment_intent_id: paymentIntentId(session),
      paid_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .in("payment_status", ["unpaid", "failed"]);
  if (error) throw error;
}

async function markOrderFailed(supabaseAdmin: any, session: any) {
  const order = await findOrderForSession(supabaseAdmin, session);
  if (!order) return;

  const { error } = await supabaseAdmin
    .from("orders")
    .update({ payment_status: "failed" })
    .eq("id", order.id)
    .eq("payment_status", "unpaid");
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    const webhookSecret = (Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "").trim();
    if (!webhookSecret) {
      console.error("STRIPE_WEBHOOK_SECRET is not configured.");
      return jsonResponse({ error: "Webhook is not configured." }, 500);
    }

    const signature =
      req.headers.get("stripe-signature") ?? req.headers.get("Stripe-Signature");
    if (!signature) {
      return jsonResponse({ error: "Missing Stripe-Signature header." }, 400);
    }

    const payload = await req.text();
    let event: Stripe.Event;
    try {
      event = await getStripe().webhooks.constructEventAsync(
        payload,
        signature,
        webhookSecret,
        undefined,
        Stripe.createSubtleCryptoProvider(),
      );
    } catch (signatureError) {
      console.error("Stripe webhook signature verification failed:", signatureError);
      return jsonResponse({ error: "Invalid webhook signature." }, 400);
    }

    const supabaseAdmin = getAdminClient();

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as any;
        if (
          session.payment_status === "paid" ||
          session.payment_status === "no_payment_required"
        ) {
          await markOrderPaid(supabaseAdmin, session);
        }
        break;
      }
      case "checkout.session.async_payment_succeeded": {
        await markOrderPaid(supabaseAdmin, event.data.object as any);
        break;
      }
      case "checkout.session.async_payment_failed": {
        await markOrderFailed(supabaseAdmin, event.data.object as any);
        break;
      }
      case "checkout.session.expired": {
        await markOrderFailed(supabaseAdmin, event.data.object as any);
        break;
      }
      default:
        // Other Stripe events are acknowledged so Stripe does not retry them.
        break;
    }

    return jsonResponse({ received: true });
  } catch (error) {
    if (error instanceof StripeConfigError) {
      console.error("Stripe configuration error:", error.message);
      return jsonResponse({ error: error.message }, 503);
    }
    console.error("Unexpected stripe-webhook error:", error);
    return jsonResponse({ error: "Webhook handler failed." }, 500);
  }
});
