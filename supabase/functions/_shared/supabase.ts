import { createClient } from "npm:@supabase/supabase-js@2.110.0";
import { HttpError } from "./errors.ts";

function getServerKey(): string {
  const legacyKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
  if (legacyKey) return legacyKey;

  // New Supabase projects expose the server key as a JSON map of secret keys.
  const rawKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (rawKeys) {
    try {
      const parsed = JSON.parse(rawKeys);
      if (typeof parsed?.default === "string" && parsed.default) {
        return parsed.default;
      }
      const firstKey = Object.values(parsed ?? {}).find(
        (value) => typeof value === "string" && value,
      );
      if (typeof firstKey === "string") return firstKey;
    } catch (error) {
      console.error("Could not parse SUPABASE_SECRET_KEYS:", error);
    }
  }

  throw new Error(
    "Missing Supabase server secret key (SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEYS).",
  );
}

export function getAdminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) {
    throw new Error("Missing SUPABASE_URL in the Edge Function environment.");
  }

  return createClient(url, getServerKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function requireUser(req: Request, supabaseAdmin: any) {
  const authHeader =
    req.headers.get("Authorization") ?? req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    throw new HttpError(401, "Please sign in to continue.");
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    throw new HttpError(401, "Your session expired. Please sign in again.");
  }
  return data.user;
}

export function parseOrderId(value: unknown): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
