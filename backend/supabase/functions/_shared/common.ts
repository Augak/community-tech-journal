import { createClient } from "npm:@supabase/supabase-js@2";

const origin = Deno.env.get("SITE_ORIGIN") ?? "";
export const corsHeaders = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-publisher-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};
export function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
export function fail(message: string, status = 400) { return reply({ error: message }, status); }
export function preflight(req: Request) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  const requestOrigin = req.headers.get("origin");
  if (requestOrigin && requestOrigin !== origin) return fail("Origin not allowed", 403);
  return null;
}
export function serviceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Server configuration missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export async function jsonBody(req: Request, maxBytes = 100_000): Promise<Record<string, unknown> | null> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) return null;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > maxBytes) return null;
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch { return null; }
}
export function text(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim(); return s.length >= min && s.length <= max ? s : null;
}
export function httpsUrl(value: unknown): string | null {
  const v = text(value, 9, 2048);
  if (!v) return null;
  try { return new URL(v).protocol === "https:" ? v : null; } catch { return null; }
}
export async function sha256Hex(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function actorHash(req: Request) {
  const pepper = Deno.env.get("HASH_PEPPER");
  if (!pepper || pepper.length < 32) throw new Error("Server configuration missing");
  // Hash only; never persist the raw address or user agent.
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ua = (req.headers.get("user-agent") ?? "unknown").slice(0, 300);
  return await sha256Hex(`${pepper}\0${ip}\0${ua}`);
}
export async function rateLimit(db: ReturnType<typeof serviceClient>, action: string, actor: string, limit: number, seconds: number) {
  const { data, error } = await db.schema("app_private").rpc("consume_rate_limit", { p_action: action, p_actor_hash: actor, p_limit: limit, p_window_seconds: seconds });
  if (error) throw error;
  return data === true;
}
export function validEmail(input: unknown): string | null {
  const e = text(input, 5, 254)?.toLowerCase();
  return e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}
export async function adminUser(req: Request, db: ReturnType<typeof serviceClient>) {
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return null;
  const { data, error } = await db.auth.getUser(bearer);
  if (error || !data.user || data.user.app_metadata?.role !== "admin") return null;
  return data.user;
}
export function randomPublisherKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return "ctpub_" + btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
export async function audit(db: ReturnType<typeof serviceClient>, adminId: string, action: string, entityType: string, entityId: string | null, details: Record<string, unknown> = {}) {
  const { error } = await db.from("admin_audit_log").insert({ admin_id: adminId, action, entity_type: entityType, entity_id: entityId, details });
  if (error) console.error("audit insert failed", error.message);
}
