import { actorHash, fail, httpsUrl, jsonBody, preflight, randomPublisherKey, rateLimit, reply, serviceClient, sha256Hex, text } from "../_shared/common.ts";

function sources(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 30) return null;
  const out: string[] = [];
  for (const v of value) { const u = httpsUrl(v); if (!u) return null; out.push(u); }
  return [...new Set(out)];
}
Deno.serve(async (req) => {
  const cors = preflight(req); if (cors) return cors;
  if (req.method !== "POST") return fail("POST required", 405);
  try {
    const db = serviceClient();
    const rawKey = req.headers.get("x-publisher-key") ?? "";
    if (!rawKey.startsWith("ctpub_") || rawKey.length < 40 || rawKey.length > 80) return fail("Invalid publisher credential", 401);
    const hash = await sha256Hex(rawKey);
    const { data: credential, error: authError } = await db.from("publisher_credentials").select("id,contributor_id,contributors!inner(id,display_name,disabled_at)").eq("key_hash", hash).is("revoked_at", null).maybeSingle();
    if (authError || !credential || (credential.contributors as any)?.disabled_at) return fail("Invalid publisher credential", 401);
    await db.from("publisher_credentials").update({ last_used_at: new Date().toISOString() }).eq("id", credential.id);
    const contributorId = credential.contributor_id;
    const b = await jsonBody(req, 60_000); if (!b) return fail("Invalid or oversized JSON", 413);
    const action = b.action;
    if (action === "dashboard") {
      const [posts, notifications, achievements, listings] = await Promise.all([
        db.from("posts").select("id,status,title,slug,published_at,created_at").eq("contributor_id", contributorId).order("created_at", { ascending: false }).limit(100),
        db.from("dashboard_notifications").select("id,kind,title,body,entity_type,entity_id,read_at,created_at").eq("audience", "contributor").eq("contributor_id", contributorId).order("created_at", { ascending: false }).limit(50),
        db.from("contributor_achievements").select("achievement_code,earned_at,achievement_definitions(name,description)").eq("contributor_id", contributorId),
        db.from("marketplace_listings").select("id,title,status,created_at").eq("contributor_id", contributorId).order("created_at", { ascending: false }).limit(100),
      ]);
      for (const r of [posts, notifications, achievements, listings]) if (r.error) throw r.error;
      const ids = (posts.data ?? []).map((p) => p.id);
      const [impressions, like, insightful, helpful] = ids.length ? await Promise.all([
        db.from("impressions").select("id", { count: "exact", head: true }).in("post_id", ids),
        db.from("reactions").select("id", { count: "exact", head: true }).in("post_id", ids).eq("kind", "like"),
        db.from("reactions").select("id", { count: "exact", head: true }).in("post_id", ids).eq("kind", "insightful"),
        db.from("reactions").select("id", { count: "exact", head: true }).in("post_id", ids).eq("kind", "helpful"),
      ]) : [{ count: 0, error: null }, { count: 0, error: null }, { count: 0, error: null }, { count: 0, error: null }];
      for (const r of [impressions, like, insightful, helpful]) if (r.error) throw r.error;
      const reactionsTotal = (like.count ?? 0) + (insightful.count ?? 0) + (helpful.count ?? 0);
      return reply({ contributor: { id: contributorId, display_name: (credential.contributors as any).display_name }, posts: posts.data, listings: listings.data, notifications: notifications.data, achievements: achievements.data, analytics: { impressions: impressions.count ?? 0, reactions: reactionsTotal, reactions_by_kind: { like: like.count ?? 0, insightful: insightful.count ?? 0, helpful: helpful.count ?? 0 } } });
    }
    if (action === "post_create") {
      const slug = text(b.slug, 1, 160); const title = text(b.title, 8, 180); const summary = text(b.summary, 30, 500); const body_markdown = text(b.body_markdown, 200, 50000); const source_urls = sources(b.source_urls ?? []);
      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !title || !summary || !body_markdown || !source_urls) return fail("Invalid post fields or source URLs");
      const attested = b.compliance_attested === true;
      const { data, error } = await db.from("posts").insert({ contributor_id: contributorId, slug, title, summary, body_markdown, source_urls, compliance_attested: attested, compliance_attested_at: attested ? new Date().toISOString() : null, status: "draft" }).select("id,slug,status,created_at").single();
      if (error) { if (error.code === "23505") return fail("Slug already exists", 409); throw error; }
      return reply({ post: data }, 201);
    }
    if (action === "post_update" || action === "post_submit") {
      const id = text(b.post_id, 36, 36); if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return fail("Valid post_id required");
      const { data: existing, error: getError } = await db.from("posts").select("id,status").eq("id", id).eq("contributor_id", contributorId).maybeSingle();
      if (getError) throw getError; if (!existing) return fail("Post not found", 404);
      if (existing.status === "published" || existing.status === "removed") return fail("Published or removed posts cannot be edited", 409);
      if (existing.status === "pending_review") return fail("Post is already awaiting editorial review", 409);
      const patch: Record<string, unknown> = {};
      for (const field of ["slug", "title", "summary", "body_markdown"] as const) if (b[field] !== undefined) {
        const bounds: Record<string, [number, number]> = { slug: [1,160], title: [8,180], summary: [30,500], body_markdown: [200,50000] };
        const value = text(b[field], ...bounds[field]); if (!value || (field === "slug" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value))) return fail(`Invalid ${field}`); patch[field] = value;
      }
      if (b.source_urls !== undefined) { const urls = sources(b.source_urls); if (!urls) return fail("Invalid HTTPS source URLs"); patch.source_urls = urls; }
      if (b.compliance_attested !== undefined) {
        if (b.compliance_attested !== true && b.compliance_attested !== false) return fail("compliance_attested must be boolean");
        patch.compliance_attested = b.compliance_attested; patch.compliance_attested_at = b.compliance_attested ? new Date().toISOString() : null;
      }
      if (action === "post_submit") {
        const { data: current, error: currentError } = await db.from("posts").select("compliance_attested,source_urls").eq("id", id).eq("contributor_id", contributorId).single();
        if (currentError) throw currentError;
        const willBeAttested = patch.compliance_attested === true || (patch.compliance_attested === undefined && current.compliance_attested === true);
        const submittedSources = (patch.source_urls as string[] | undefined) ?? current.source_urls ?? [];
        if (!willBeAttested) return fail("Compliance attestation is required before review");
        if (!submittedSources.length) return fail("At least one HTTPS source is required before review");
        patch.status = "pending_review"; patch.moderation_note = null;
      }
      if (!Object.keys(patch).length) return fail("No changes supplied");
      const { data, error } = await db.from("posts").update(patch).eq("id", id).eq("contributor_id", contributorId).eq("status", existing.status).select("id,slug,status,updated_at").single();
      if (error) { if (error.code === "23505") return fail("Slug already exists", 409); if (error.code === "PGRST116") return fail("Post changed; reload before editing", 409); throw error; }
      return reply({ post: data });
    }
    if (action === "listing_create") {
      const title = text(b.title, 5, 140); const description = text(b.description, 20, 5000); const category = text(b.category, 2, 60); const url = httpsUrl(b.url);
      const price_label = b.price_label == null || b.price_label === "" ? null : text(b.price_label, 1, 80);
      if (!title || !description || !category || !url || (b.price_label && !price_label)) return fail("Invalid listing fields; HTTPS URL required");
      const { data, error } = await db.from("marketplace_listings").insert({ contributor_id: contributorId, title, description, category, url, price_label, status: "pending_review" }).select("id,title,status,created_at").single();
      if (error) throw error; return reply({ listing: data }, 201);
    }
    if (action === "notifications_read") {
      const id = text(b.notification_id, 36, 36); if (!id) return fail("notification_id required");
      const { error, count } = await db.from("dashboard_notifications").update({ read_at: new Date().toISOString() }, { count: "exact" }).eq("id", id).eq("audience", "contributor").eq("contributor_id", contributorId);
      if (error) throw error; return reply({ ok: true, updated: count ?? 0 });
    }
    return fail("Unknown action");
  } catch (e) { console.error("publisher error", e); return fail("Request could not be completed", 500); }
});
