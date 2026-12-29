import { readFile } from "node:fs/promises";
import path from "node:path";

// Loads VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY / SUPABASE_ACCESS_TOKEN.
try {
  process.loadEnvFile(".env");
} catch {
  // .env is optional if the variables are already set in the environment.
}

const token = process.env.SUPABASE_ACCESS_TOKEN;
const supabaseUrl = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

function fail(message) {
  console.error(`\n[error] ${message}\n`);
  process.exit(1);
}

if (!supabaseUrl) fail("Missing VITE_SUPABASE_URL in .env.");
if (!token) {
  fail(
    "Missing SUPABASE_ACCESS_TOKEN in .env.\n" +
      "Create a Personal Access Token at https://supabase.com/dashboard/account/tokens\n" +
      "and add this line to .env (never commit it):\n\n" +
      "  SUPABASE_ACCESS_TOKEN=sbp_...\n",
  );
}

let projectRef;
try {
  projectRef = process.env.SUPABASE_PROJECT_REF || new URL(supabaseUrl).hostname.split(".")[0];
} catch {
  fail(`VITE_SUPABASE_URL is not a valid URL: ${supabaseUrl}`);
}
if (!projectRef) fail("Could not determine the Supabase project ref from VITE_SUPABASE_URL.");

const sqlFile = process.argv[2] || "supabase/setup.sql";
const sql = await readFile(sqlFile, "utf8");
console.log(`Applying ${path.basename(sqlFile)} to project ${projectRef} ...`);

const response = await fetch(
  `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql, read_only: false }),
  },
);

const responseText = await response.text();
if (!response.ok) {
  const needsWritePermission =
    /Missing required permission|database_migrations_write|read-only transaction|read_only_sql_transaction/i.test(
      responseText,
    );
  fail(
    `Supabase Management API returned HTTP ${response.status}:\n${responseText.slice(0, 2000)}` +
      (needsWritePermission
        ? "\n\nThe access token is read-only or lacks database write permission.\n" +
          "Create a new Personal Access Token at https://supabase.com/dashboard/account/tokens\n" +
          "with the Database permission set to 'Read and write' (or a full-access token),\n" +
          "replace SUPABASE_ACCESS_TOKEN in .env, then run `npm run db:setup` again."
        : ""),
  );
}
console.log("SQL applied successfully.");

// Verify through the public REST API (asks PostgREST to reload its schema cache).
async function countRows(table) {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/${table}?select=*&limit=1`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          Prefer: "count=exact",
        },
      },
    );
    if (res.ok) {
      const range = res.headers.get("content-range") || "";
      const total = Number(range.split("/")[1]);
      return total;
    }
    if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, 1000));
    else throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`);
  }
  return NaN;
}

try {
  const productCount = await countRows("products");
  const categoryCount = await countRows("categories");
  console.log(`Verified in Supabase: ${productCount} products, ${categoryCount} categories.`);
  if (productCount !== 117 || categoryCount !== 18) {
    console.warn(
      "Warning: expected 117 products and 18 categories. Check the SQL result above.",
    );
  }
} catch (error) {
  fail(`SQL ran, but verification failed: ${error.message}`);
}
