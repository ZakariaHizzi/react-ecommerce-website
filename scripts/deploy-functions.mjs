import { readFile } from "node:fs/promises";
import path from "node:path";

// Loads VITE_SUPABASE_URL / SUPABASE_ACCESS_TOKEN from .env when present.
try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional if the variables are already set in the environment.
}

function fail(message) {
  console.error(`\n[error] ${message}\n`);
  process.exit(1);
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const token = (process.env.SUPABASE_ACCESS_TOKEN || "").trim();

if (!supabaseUrl) fail("Missing VITE_SUPABASE_URL in .env.");
if (!token) {
  fail(
    "Missing SUPABASE_ACCESS_TOKEN in .env.\n" +
      "Create a Personal Access Token at https://supabase.com/dashboard/account/tokens\n" +
      "and add SUPABASE_ACCESS_TOKEN=sbp_... to .env (never commit it).",
  );
}

let projectRef;
try {
  projectRef =
    process.env.SUPABASE_PROJECT_REF ||
    new URL(supabaseUrl).hostname.split(".")[0];
} catch {
  fail("VITE_SUPABASE_URL is not a valid URL.");
}
if (!projectRef) {
  fail("Could not determine the Supabase project ref from VITE_SUPABASE_URL.");
}

const projectDir = process.cwd();
const SHARED_FILES = [
  "supabase/functions/_shared/cors.ts",
  "supabase/functions/_shared/errors.ts",
  "supabase/functions/_shared/stripe.ts",
  "supabase/functions/_shared/supabase.ts",
];

const FUNCTIONS = [
  { name: "create-checkout-session", verifyJwt: true },
  { name: "verify-checkout-session", verifyJwt: true },
  // Stripe calls this endpoint directly and signs each request instead of
  // sending a Supabase JWT, so JWT verification must stay disabled for it.
  { name: "stripe-webhook", verifyJwt: false },
];

const only = process.argv.slice(2);
const selected = only.length
  ? FUNCTIONS.filter((fn) => only.includes(fn.name))
  : FUNCTIONS;

if (selected.length === 0) {
  fail(
    `Unknown function name(s): ${only.join(", ")}.\n` +
      `Available: ${FUNCTIONS.map((fn) => fn.name).join(", ")}`,
  );
}

for (const fn of selected) {
  const entrypoint = `supabase/functions/${fn.name}/index.ts`;
  const form = new FormData();
  form.append(
    "metadata",
    JSON.stringify({
      name: fn.name,
      entrypoint_path: entrypoint,
      verify_jwt: fn.verifyJwt,
    }),
  );

  for (const rel of [entrypoint, ...SHARED_FILES]) {
    const content = await readFile(path.join(projectDir, rel), "utf8");
    form.append("file", new Blob([content], { type: "text/plain" }), rel);
  }

  console.log(`Deploying ${fn.name} (verify_jwt: ${fn.verifyJwt}) ...`);
  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/functions/deploy?slug=${encodeURIComponent(fn.name)}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    },
  );
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }

  if (!response.ok) {
    const permissionIssue =
      /edge_functions_write|Missing required permission/i.test(text);
    fail(
      `Failed to deploy ${fn.name} (HTTP ${response.status}):\n${text.slice(0, 1500)}` +
        (permissionIssue
          ? "\n\nSUPABASE_ACCESS_TOKEN lacks Edge Functions write permission.\n" +
            "Create a token with Edge Functions permission (or use the Supabase MCP server / dashboard) and retry."
          : ""),
    );
  }

  console.log(
    `  -> ${body?.status || "ACTIVE"} (version ${body?.version ?? "?"})`,
  );
}

console.log("\nAll selected Edge Functions are deployed.");
