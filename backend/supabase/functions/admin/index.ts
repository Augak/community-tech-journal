import { adminUser, audit, fail, jsonBody, preflight, randomPublisherKey, reply, serviceClient, sha256Hex, text } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const cors = preflight(req); if (cors) return cors;
  if (req.method !== "POST") return fail("POST required", 405);
  try {
    const db = serviceClient(); const admin = await adminUser(req, db);
    if (!admin) return fail("Administrator access required", 403);
    const b = await jsonBody(req, 20_000); if (!b) return fail("Invalid or oversized JSON", 413);
    const action = b.action;
    if (action === "dashboard") {
      const [apps, posts, listings, contributors] = await Promise.all([
        db.from("contributor_applications").select("id,display_name,email,bio,portfolio_url,consent_terms,consent_privacy,consent_version,consent_at,created_at").eq("status", "pending").order("created_at", { ascending: true }).limit(100),
        db.from("posts").select("id,title,slug,summary,source_urls,compliance_attested,status,created_at,contributors(display_name,email)").eq("status", "pending_review").order("created_at", { ascending: true }).limit(100),
        db.from("marketplace_listings").select("id,title,description,category,url,price_label,status,created_at,contributors(display_name,email)").eq("status", "pending_review").order("created_at", { ascending: true }).limit(100),
        db.from("contributors").select("id,display_name,email,approved_at,disabled_at").order("approved_at", { ascending: false }).limit(200),
      ]);
      for (const r of [apps, posts, listings, contributors]) if (r.error) throw r.error;
      return reply({ applications: apps.data, pending_posts: posts.data, pending_listings: listings.data, contributors: contributors.data });
    }
    if (action === "review_application") {
      const id = text(b.application_id, 36, 36); const decision = b.decision;
      if (!id || !/^[0-9a-f-]{36}$/i.test(id) || !(["approved", "rejected"] as unknown[]).includes(decision)) return fail("application_id and approved/rejected decision required");
      const note = text(b.note ?? "", 0, 2000); if (note === null) return fail("Note too long");
      const { data, error } = await db.schema("app_private").rpc("review_application", { p_application_id: id, p_decision: decision, p_note: note, p_admin_id: admin.id });
      if (error) { console.error("review application failed", error.message); return fail("Application review failed (it may already be reviewed)", 409); }
      return reply({ reviewed: true, decision, contributor_id: data ?? null, publisher_key: null, message: decision === "approved" ? "Approved. Issue a publisher key separately; it is shown only once." : "Application rejected." });
    }
    if (action === "moderate_post" || action === "moderate_listing") {
      const id = text(action === "moderate_post" ? b.post_id : b.listing_id, 36, 36);
      const decision = b.decision; const note = text(b.note ?? "", 0, 2000);
      if (!id || !/^[0-9a-f-]{36}$/i.test(id) || !(["published", "rejected", "removed"] as unknown[]).includes(decision) || note === null) return fail("Valid item ID, decision, and note required");
      const rpc = action === "moderate_post" ? "moderate_post" : "moderate_listing";
      const args = action === "moderate_post" ? { p_post_id: id, p_decision: decision, p_note: note, p_admin_id: admin.id } : { p_listing_id: id, p_decision: decision, p_note: note, p_admin_id: admin.id };
      const { error } = await db.schema("app_private").rpc(rpc, args);
      if (error) { console.error(`${rpc} failed`, error.message); return fail("Moderation failed; item may not be awaiting review", 409); }
      return reply({ moderated: true, decision });
    }
    if (action === "issue_publisher_key") {
      const contributor_id = text(b.contributor_id, 36, 36); if (!contributor_id || !/^[0-9a-f-]{36}$/i.test(contributor_id)) return fail("Valid contributor_id required");
      const label = text(b.label ?? "publisher key", 1, 80); if (!label) return fail("Invalid label");
      const { data: c, error: ce } = await db.from("contributors").select("id,disabled_at").eq("id", contributor_id).maybeSingle();
      if (ce || !c || c.disabled_at) return fail("Active contributor not found", 404);
      const token = randomPublisherKey(); const tokenHash = await sha256Hex(token);
      const { error } = await db.from("publisher_credentials").insert({ contributor_id, key_hash: tokenHash, key_prefix: token.slice(0, 14), label });
      if (error) throw error;
      await audit(db, admin.id, "publisher_key_issued", "contributor", contributor_id, { prefix: token.slice(0, 14), label });
      return reply({ publisher_key: token, warning: "Copy this key now. It cannot be retrieved again; revoke and issue a replacement if lost." }, 201);
    }
    if (action === "revoke_publisher_key") {
      const id = text(b.credential_id, 36, 36); if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return fail("Valid credential_id required");
      const { data, error } = await db.from("publisher_credentials").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("revoked_at", null).select("id,contributor_id").maybeSingle();
      if (error) throw error; if (!data) return fail("Active key not found", 404);
      await audit(db, admin.id, "publisher_key_revoked", "credential", data.id, { contributor_id: data.contributor_id });
      return reply({ revoked: true });
    }
    if (action === "list_keys") {
      const contributor_id = text(b.contributor_id, 36, 36); if (!contributor_id) return fail("contributor_id required");
      const { data, error } = await db.from("publisher_credentials").select("id,key_prefix,label,created_at,last_used_at,revoked_at").eq("contributor_id", contributor_id).order("created_at", { ascending: false });
      if (error) throw error; return reply({ credentials: data });
    }
    if (action === "disable_contributor") {
      const id = text(b.contributor_id, 36, 36); if (!id) return fail("contributor_id required");
      const disabled = b.disabled === true;
      const { data, error } = await db.from("contributors").update({ disabled_at: disabled ? new Date().toISOString() : null }).eq("id", id).select("id").maybeSingle();
      if (error) throw error; if (!data) return fail("Contributor not found", 404);
      if (disabled) await db.from("publisher_credentials").update({ revoked_at: new Date().toISOString() }).eq("contributor_id", id).is("revoked_at", null);
      await audit(db, admin.id, disabled ? "contributor_disabled" : "contributor_enabled", "contributor", id);
      return reply({ contributor_id: id, disabled });
    }
    if (action === "admin_notifications") {
      const { data, error } = await db.from("dashboard_notifications").select("id,kind,title,body,entity_type,entity_id,read_at,created_at").eq("audience", "admin").order("created_at", { ascending: false }).limit(100);
      if (error) throw error; return reply({ notifications: data });
    }
    if (action === "notification_read") {
      const id = text(b.notification_id, 36, 36); if (!id) return fail("notification_id required");
      const { error } = await db.from("dashboard_notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("audience", "admin");
      if (error) throw error; return reply({ ok: true });
    }
    return fail("Unknown action");
  } catch (e) { console.error("admin endpoint error", e); return fail("Request could not be completed", 500); }
});
