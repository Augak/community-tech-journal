import { actorHash, fail, jsonBody, preflight, rateLimit, reply, serviceClient, text } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const cors = preflight(req); if (cors) return cors;
  try {
    const db = serviceClient();
    if (req.method === "GET") {
      const u = new URL(req.url); const action = u.searchParams.get("action") ?? "posts";
      if (action === "posts") {
        const limit = Math.min(Math.max(Number(u.searchParams.get("limit") ?? 20) || 20, 1), 50);
        const { data, error } = await db.from("posts").select("id,slug,title,summary,body_markdown,source_urls,published_at,contributors(display_name)").eq("status", "published").order("published_at", { ascending: false }).limit(limit);
        if (error) throw error; return reply({ posts: data });
      }
      if (action === "post") {
        const slug = text(u.searchParams.get("slug"), 1, 160); if (!slug) return fail("slug required");
        const { data, error } = await db.from("posts").select("id,slug,title,summary,body_markdown,source_urls,published_at,contributors(display_name)").eq("status", "published").eq("slug", slug).maybeSingle();
        if (error) throw error; if (!data) return fail("Not found", 404);
        const [like, insightful, helpful, impressions] = await Promise.all([
          db.from("reactions").select("id", { count: "exact", head: true }).eq("post_id", data.id).eq("kind", "like"),
          db.from("reactions").select("id", { count: "exact", head: true }).eq("post_id", data.id).eq("kind", "insightful"),
          db.from("reactions").select("id", { count: "exact", head: true }).eq("post_id", data.id).eq("kind", "helpful"),
          db.from("impressions").select("id", { count: "exact", head: true }).eq("post_id", data.id),
        ]);
        for (const r of [like, insightful, helpful, impressions]) if (r.error) throw r.error;
        const reaction_counts = { like: like.count ?? 0, insightful: insightful.count ?? 0, helpful: helpful.count ?? 0 };
        return reply({ post: data, reaction_counts, impressions: impressions.count ?? 0 });
      }
      if (action === "listings") {
        const { data, error } = await db.from("marketplace_listings").select("id,title,description,category,price_label,url,created_at,contributors(display_name)").eq("status", "published").order("created_at", { ascending: false }).limit(50);
        if (error) throw error; return reply({ listings: data });
      }
      return fail("Unknown action");
    }
    if (req.method !== "POST") return fail("GET or POST required", 405);
    const b = await jsonBody(req, 4000); if (!b) return fail("Invalid or oversized JSON", 413);
    const post_id = text(b.post_id, 36, 36); if (!post_id || !/^[0-9a-f-]{36}$/i.test(post_id)) return fail("Valid post_id required");
    const { data: post, error: lookupError } = await db.from("posts").select("id,contributor_id").eq("id", post_id).eq("status", "published").maybeSingle();
    if (lookupError) throw lookupError; if (!post) return fail("Not found", 404);
    const actor = await actorHash(req);
    if (b.action === "react") {
      const kind = b.kind; if (!(["like", "insightful", "helpful"] as unknown[]).includes(kind)) return fail("Unsupported reaction");
      if (!await rateLimit(db, "reaction", actor, 40, 3600)) return fail("Reaction limit reached", 429);
      const { error } = await db.from("reactions").upsert({ post_id, kind, actor_hash: actor }, { onConflict: "post_id,kind,actor_hash", ignoreDuplicates: true });
      if (error) throw error;
      const { error: rewardError } = await db.schema("app_private").rpc("refresh_achievements", { p_contributor_id: post.contributor_id });
      if (rewardError) throw rewardError;
      const { count, error: countError } = await db.from("reactions").select("id", { count: "exact", head: true }).eq("post_id", post_id).eq("kind", kind);
      if (countError) throw countError;
      return reply({ ok: true, kind, count: count ?? 0 });
    }
    if (b.action === "impression") {
      if (!await rateLimit(db, "impression", actor, 180, 3600)) return fail("Impression limit reached", 429);
      const { error } = await db.from("impressions").upsert({ post_id, actor_hash: actor, bucket_date: new Date().toISOString().slice(0, 10) }, { onConflict: "post_id,actor_hash,bucket_date", ignoreDuplicates: true });
      if (error) throw error;
      return reply({ ok: true });
    }
    return fail("Unknown action");
  } catch (e) { console.error("public-api error", e); return fail("Request could not be completed", 500); }
});
