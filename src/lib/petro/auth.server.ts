import type { SupabaseClient } from "@supabase/supabase-js";

export async function adminClient(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

/** Decode a JWT's exp (seconds) without verifying it. */
export function jwtExp(token: string): number | null {
  try {
    const b64 = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

export async function getPetroToken(admin: SupabaseClient): Promise<string | null> {
  const { data } = await admin.from("petro_settings").select("token").eq("id", 1).maybeSingle();
  const dbToken: string | null = (data as { token?: string } | null)?.token ?? null;
  const envToken = process.env["PETRO_TOKEN"] || null;
  if (!dbToken) return envToken;
  if (!envToken) return dbToken;
  return (jwtExp(envToken) ?? 0) > (jwtExp(dbToken) ?? 0) ? envToken : dbToken;
}

export function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
