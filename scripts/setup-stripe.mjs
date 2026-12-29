import { readFile, writeFile } from "node:fs/promises";

// Loads the local values from .env (never commit this file).
try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional if the variables are already set in the environment.
}

function fail(message) {
  console.error(`\n[error] ${message}\n`);
  process.exit(1);
}

const supabaseUrl = (process.env.VITE_SUPABASE_URL || "").trim();
const accessToken = (process.env.SUPABASE_ACCESS_TOKEN || "").trim();
const secretKey = (process.env.STRIPE_SECRET_KEY || "").trim();
let webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || "").trim();

if (!supabaseUrl) fail("Missing VITE_SUPABASE_URL in .env.");
if (!secretKey) {
  fail(
    "Missing STRIPE_SECRET_KEY in .env.\n" +
      "Copy the test-mode secret key from Stripe Dashboard -> Developers -> API keys\n" +
      "and add this line to .env (never commit it):\n\n" +
      "  STRIPE_SECRET_KEY=sk_test_...\n",
  );
}
if (!secretKey.startsWith("sk_test_") && !secretKey.startsWith("rk_test_")) {
  fail(
    "STRIPE_SECRET_KEY must be a Stripe sandbox (test-mode) key starting with\n" +
      "sk_test_ or rk_test_. Live keys are intentionally refused by this project.",
  );
}

let projectRef;
try {
  projectRef = process.env.SUPABASE_PROJECT_REF || new URL(supabaseUrl).hostname.split(".")[0];
} catch {
  fail("VITE_SUPABASE_URL is not a valid URL.");
}
if (!projectRef) fail("Could not determine the Supabase project ref from VITE_SUPABASE_URL.");

const webhookUrl = `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/stripe-webhook`;
const WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
];

async function stripeRequest(endpoint, options = {}) {
  const response = await fetch(`https://api.stripe.com/v1${endpoint}`, {
    method: options.method || "GET",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      ...(options.form
        ? { "Content-Type": "application/x-www-form-urlencoded" }
        : {}),
    },
    body: options.form ? options.form.toString() : undefined,
  });

  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  if (!response.ok) {
    const detail =
      body?.error?.message || body?.message || String(body).slice(0, 500);
    throw new Error(`Stripe API returned HTTP ${response.status}: ${detail}`);
  }
  return body;
}

async function saveEnvValue(name, value) {
  let content = "";
  try {
    content = await readFile(".env", "utf8");
  } catch {
    // The file will be created below.
  }

  const pattern = new RegExp(`^${name}=.*$`, "m");
  if (pattern.test(content)) {
    content = content.replace(pattern, `${name}=${value}`);
  } else {
    const trimmed = content.replace(/\s*$/, "");
    content = `${trimmed}${trimmed ? "\n" : ""}${name}=${value}\n`;
  }
  await writeFile(".env", content, "utf8");
}

console.log(`Checking Stripe sandbox webhook endpoints for ${webhookUrl} ...`);
const endpointList = await stripeRequest("/webhook_endpoints?limit=100");
const matchingEndpoints = (endpointList?.data || []).filter(
  (endpoint) => endpoint?.url === webhookUrl && !endpoint?.deleted,
);

const hasRealWebhookSecret = /^whsec_[A-Za-z0-9_+/=]{16,}$/.test(webhookSecret);
if (matchingEndpoints.length > 0 && hasRealWebhookSecret) {
  console.log(
    `Using existing Stripe webhook endpoint ${matchingEndpoints[0].id} with STRIPE_WEBHOOK_SECRET from .env.`,
  );
} else {
  // Stripe only reveals a webhook signing secret when the endpoint is created.
  // In sandbox mode it is safe to replace an old endpoint for the same URL so
  // the script can always store a matching secret in .env and Supabase.
  for (const endpoint of matchingEndpoints) {
    console.log(`Replacing old webhook endpoint ${endpoint.id} ...`);
    await stripeRequest(`/webhook_endpoints/${endpoint.id}`, {
      method: "DELETE",
    });
  }

  const form = new URLSearchParams();
  form.set("url", webhookUrl);
  form.set("description", "React ecommerce sandbox checkout");
  for (const event of WEBHOOK_EVENTS) form.append("enabled_events[]", event);

  const endpoint = await stripeRequest("/webhook_endpoints", {
    method: "POST",
    form,
  });
  if (!endpoint?.id || !endpoint?.secret) {
    throw new Error("Stripe did not return a webhook signing secret.");
  }

  webhookSecret = endpoint.secret;
  console.log(`Created Stripe webhook endpoint ${endpoint.id}.`);
  await saveEnvValue("STRIPE_WEBHOOK_SECRET", webhookSecret);
  console.log("Saved STRIPE_WEBHOOK_SECRET to .env.");
}

if (!accessToken) {
  console.error(
    "\n[warning] Missing SUPABASE_ACCESS_TOKEN, so the secrets were not sent to Supabase.\n" +
      "Add these in Supabase Dashboard -> Edge Functions -> Secrets:\n" +
      "  STRIPE_SECRET_KEY (from .env)\n" +
      "  STRIPE_WEBHOOK_SECRET (already saved in .env)",
  );
  process.exit(1);
}

console.log("Saving Stripe secrets to Supabase Edge Function secrets ...");
const secretsResponse = await fetch(
  `https://api.supabase.com/v1/projects/${projectRef}/secrets`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      { name: "STRIPE_SECRET_KEY", value: secretKey },
      { name: "STRIPE_WEBHOOK_SECRET", value: webhookSecret },
    ]),
  },
);
const secretsText = await secretsResponse.text();
if (!secretsResponse.ok) {
  console.error(
    `\n[error] Supabase Management API returned HTTP ${secretsResponse.status}:\n` +
      `${secretsText.slice(0, 1500)}\n\n` +
      "Your SUPABASE_ACCESS_TOKEN could not update Edge Function secrets.\n" +
      "STRIPE_WEBHOOK_SECRET is saved in .env. Add both secrets manually in\n" +
      "Supabase Dashboard -> Edge Functions -> Secrets:\n" +
      "  STRIPE_SECRET_KEY = value from .env\n" +
      "  STRIPE_WEBHOOK_SECRET = value from .env\n" +
      "(or use a token with Edge Functions secrets write permission, then rerun\n" +
      "`npm run stripe:setup`).",
  );
  process.exit(1);
}

console.log("Saved STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to Supabase.");
console.log(
  "\nStripe sandbox is configured. Test card: 4242 4242 4242 4242, any future expiry date, any CVC.",
);
