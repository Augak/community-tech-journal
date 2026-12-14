# Community Tech Publishing backend

Self-contained Supabase/Postgres backend for a moderated tech publishing community. Uses the Supabase free-tier compatible stack: PostgreSQL, Auth for administrators only, and Edge Functions. Readers and publishers do not need Supabase Auth accounts; publishers receive a one-time-displayed API key after admin approval.

## What is implemented

- Contributor applications with required terms/privacy consent booleans, consent version and server timestamp; pending-duplicate protection and hashed-IP rate limits.
- Admin-only application review; approval atomically creates an approved contributor.
- Publisher credentials: random high-entropy `ctpub_…` tokens; only SHA-256 digests and a display prefix are stored. Issuance is admin-only and returns the raw token once; revoke/replace if lost.
- Contributor post drafts, compliance attestation, HTTPS source URL list, submit-for-review workflow; published-only public feed and detail routes.
- Moderated marketplace listings.
- Anonymous reactions (`like`, `insightful`, `helpful`) and deduplicated daily impressions, using peppered IP+user-agent hashes rather than reader accounts.
- Publisher dashboard analytics, status lists, notifications, earned achievements (`first_article`, `five_articles`, `hundred_reactions`). Admin queues, moderation, audit trail and notifications.
- RLS enabled across application, credential, editorial, analytics and moderation tables. Client SQL access is read-only for published material; every write goes through a server-side Edge Function. Admin endpoints verify Supabase Auth and the trusted `app_metadata.role=admin` claim before using the service role.

## Local setup

Prerequisites: Supabase CLI, Docker for local Supabase, Deno-compatible Supabase Edge Runtime.

1. From this folder, run `supabase start`, then `supabase db reset` (or link a Supabase project and run `supabase db push`). Migrations are in `supabase/migrations/`.
2. Configure Supabase Auth for the administrator only. Public signups are not needed; turn them off in the hosted Auth settings. Create admin users through a trusted process, then assign the role in `app_metadata` using the Supabase Admin API. Example trusted Node script (run only on an admin workstation/server; never commit credentials):

   ```js
   import { createClient } from '@supabase/supabase-js'
   const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
   const { data, error } = await admin.auth.admin.updateUserById('AUTH_USER_UUID', {
     app_metadata: { role: 'admin' }
   })
   if (error) throw error
   ```

   Assigning a role in `user_metadata` is not sufficient and must never be trusted.
3. Set Edge Function secrets in local `.env` (not committed) and load via `supabase secrets set` for hosted use:

   ```text
   SUPABASE_URL=...
   SUPABASE_SERVICE_ROLE_KEY=...
   SITE_ORIGIN=https://your-frontend.example
   HASH_PEPPER=<at-least-32-random-secret-bytes>
   CONSENT_VERSION=community-v1
   ```

   `SITE_ORIGIN` must be the exact frontend origin. Generate HASH_PEPPER from a cryptographically secure random source. Rotate it only with awareness that old actor hashes will no longer deduplicate against new events. The Supabase project URL and anon key may be used by a frontend for public SQL reads; never expose the service-role key or HASH_PEPPER.
4. Run locally with `supabase functions serve --env-file .env`. Functions have `verify_jwt=false` so public routes work without accounts; `admin` independently verifies the bearer token and trusted app-metadata role, and `publisher` verifies its own `x-publisher-key`.
5. Frontend rendering requirements: render article Markdown through a maintained sanitizer/allowlist (never inject raw Markdown-derived HTML unsanitized); escape user-supplied names, descriptions and notes; show source links; use the same consent version in the application form; invoke the Edge Functions over HTTPS.

## Edge Function contracts

Base URL: `<SUPABASE_URL>/functions/v1`. JSON requests. CORS permits only configured `SITE_ORIGIN` (server-to-server requests without Origin are accepted). Error responses use `{ "error": "..." }`.

### `POST /apply` — public

```json
{
  "display_name":"A. Contributor",
  "email":"person@example.com",
  "bio":"A short contributor biography, at least twenty characters.",
  "portfolio_url":"https://example.com/",
  "consent_terms":true,
  "consent_privacy":true,
  "consent_version":"community-v1"
}
```

Returns `201` with application id/status. Consent version must equal the configured current version. Does not send email; application status is handled in admin dashboard.

### `GET /public-api?action=posts&limit=20` — public
Returns published posts newest-first. `GET /public-api?action=post&slug=...` returns a published post plus reaction and impression counts. `GET /public-api?action=listings` returns published marketplace listings.

### `POST /public-api` — public event collection
`{"action":"react","post_id":"UUID","kind":"like|insightful|helpful"}` or `{"action":"impression","post_id":"UUID"}`. Reactions dedupe per peppered network/user-agent hash for the lifetime of that reaction; impressions dedupe once per UTC day. These are abuse-resistant approximations, not person-level analytics.

### `POST /publisher` — approved publisher
Send `x-publisher-key: ctpub_…` and one of:

- `{"action":"dashboard"}` — own posts/listings/statuses, notifications, analytics and achievements.
- `{"action":"post_create","slug":"...","title":"...","summary":"...","body_markdown":"...","source_urls":["https://..."],"compliance_attested":true}` — creates a draft. Source citations are required at submission, not draft creation.
- `{"action":"post_update","post_id":"UUID", ...fields}` — edits own non-published/non-removed post.
- `{"action":"post_submit","post_id":"UUID", ...optional changed fields}` — requires compliance attestation and at least one HTTPS source; enters moderation queue.
- `{"action":"listing_create","title":"...","description":"...","category":"...","url":"https://...","price_label":"..."}` — enters listing review.
- `{"action":"notifications_read","notification_id":"UUID"}`.

### `POST /admin` — authenticated administrator
Send `Authorization: Bearer <Supabase access token>`. Each call checks the current user's trusted `app_metadata.role`.

Actions: `dashboard`; `review_application` (`application_id`, `decision: approved|rejected`, optional `note`); `moderate_post` or `moderate_listing` (`post_id`/`listing_id`, `decision: published|rejected|removed`, optional `note`); `issue_publisher_key` (`contributor_id`, optional `label`, returns the secret once); `list_keys`; `revoke_publisher_key` (`credential_id`); `disable_contributor` (`contributor_id`, `disabled:boolean`, revokes active keys on disable); `admin_notifications`; `notification_read`.

After application approval, call `issue_publisher_key` separately and deliver the returned secret to the contributor over a secure channel; this backend intentionally does not email secrets.

## Migrations and permissions

- `202612140001_core.sql`: domain tables, constraints, RLS, achievements, and audit schema.
- `202612140002_rate_limits.sql`: atomic rate-limits and service-role-only grants.
- `202612140003_admin_workflows.sql`: transactional approval/moderation RPCs.
- `202612140004_public_names_and_rewards.sql`: public name-only contributor access and achievement notifications.

`app_private` is listed among API schemas so Edge Functions can call narrowly granted RPCs. Its functions revoke execute from `public`, `anon`, and `authenticated`, and grant service-role execute only. Do not grant the service role to browser code. Admin writes are not exposed as direct client SQL policies.

## Limitations / production follow-up

- No email delivery, passwordless publisher account, payment processing, file/media upload, automatic plagiarism/fact checking, or full admin web UI. A frontend must be built separately against these contracts.
- A publisher API key is a bearer secret: store it securely, send only over HTTPS, and rotate/revoke if exposed. Hashing protects it at rest, not in a compromised publisher device.
- Anonymous IP+user-agent hashes can group readers behind NAT or vary with browsers; they are not reliable unique humans and may be affected by proxy header configuration. The pepper prevents straightforward offline guessing of the hash inputs. Consider CAPTCHA/WAF for public abuse and a documented retention policy.
- Rate-limit event rows need periodic cleanup. Run a trusted maintenance job to delete rows older than a few days from `public.rate_limit_events`; never expose that operation to clients.
- `source_urls` and attestation are moderation aids, not proof of originality or legal compliance. Admins must review. Enforce safe Markdown rendering and appropriate content/retention/privacy policies in the frontend and deployment.
- Admin role assignment is a privileged Auth operation; protect the service-role key and bootstrap admins out-of-band.
- Supabase free tier quotas and availability can change. No live project was linked, migrated, deployed, or provisioned by this implementation.

## Verification

Run `python3 tests/verify_backend.py` for repository-level guardrail checks. These checks are static and do not replace running the migrations against a real Supabase/Postgres instance or endpoint integration tests.
