import Stripe from "npm:stripe@23.4.0";

export class StripeConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StripeConfigError";
  }
}

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  if (stripeClient) return stripeClient;

  const secretKey = (Deno.env.get("STRIPE_SECRET_KEY") ?? "").trim();
  if (!secretKey) {
    throw new StripeConfigError(
      "Stripe is not configured on the server yet. Add the STRIPE_SECRET_KEY Supabase secret.",
    );
  }

  // This project is wired for Stripe sandbox (test mode) only. Refuse a live
  // key so a misconfigured secret can never charge real cards by accident.
  if (!secretKey.startsWith("sk_test_") && !secretKey.startsWith("rk_test_")) {
    throw new StripeConfigError(
      "Stripe sandbox mode requires a test-mode secret key (sk_test_...).",
    );
  }

  stripeClient = new Stripe(secretKey, {
    httpClient: Stripe.createFetchHttpClient(),
  });
  return stripeClient;
}
