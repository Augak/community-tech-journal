import { actorHash, fail, jsonBody, preflight, rateLimit, reply, serviceClient, text, validEmail, httpsUrl } from "../_shared/common.ts";

Deno.serve(async (req) => {
  const cors = preflight(req); if (cors) return cors;
  if (req.method !== "POST") return fail("POST required", 405);
  try {
    const b = await jsonBody(req, 12_000); if (!b) return fail("Invalid or oversized JSON", 413);
    const display_name = text(b.display_name, 2, 100);
    const email = validEmail(b.email);
    const bio = text(b.bio, 20, 2000);
    const portfolio_url = b.portfolio_url == null || b.portfolio_url === "" ? null : httpsUrl(b.portfolio_url);
    if (!display_name || !email || !bio || (b.portfolio_url && !portfolio_url)) return fail("Check name, email, bio, and HTTPS portfolio URL");
    if (b.consent_terms !== true || b.consent_privacy !== true) return fail("Both terms and privacy consents are required");
    const consent_version = text(b.consent_version, 1, 40);
    const currentConsentVersion = Deno.env.get("CONSENT_VERSION");
    if (!consent_version || !currentConsentVersion || consent_version !== currentConsentVersion) return fail("Please accept the current terms and privacy notice");
    const db = serviceClient(); const actor = await actorHash(req);
    if (!await rateLimit(db, "application", actor, 3, 86400)) return fail("Application limit reached; try again later", 429);
    const { data, error } = await db.from("contributor_applications").insert({ display_name, email, bio, portfolio_url, consent_terms: true, consent_privacy: true, consent_version }).select("id,status,created_at").single();
    if (error) {
      if (error.code === "23505") return fail("A pending application already exists for this email", 409);
      console.error("application insert failed", error.message); return fail("Could not submit application", 500);
    }
    await db.from("dashboard_notifications").insert({ audience: "admin", kind: "application_received", title: "New contributor application", body: `${display_name} submitted an application.`, entity_type: "application", entity_id: data.id });
    return reply({ application: data, message: "Application received for review." }, 201);
  } catch (e) { console.error("apply error", e); return fail("Server configuration or request error", 500); }
});
