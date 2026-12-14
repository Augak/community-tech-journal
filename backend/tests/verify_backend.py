from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = "\n".join(p.read_text() for p in sorted((ROOT / "supabase/migrations").glob("*.sql")))

class BackendGuardrailTests(unittest.TestCase):
    def test_sensitive_tables_are_rls_enabled(self):
        for table in ["contributor_applications", "contributors", "publisher_credentials", "posts", "reactions", "impressions", "marketplace_listings", "dashboard_notifications", "contributor_achievements", "admin_audit_log", "rate_limit_events"]:
            self.assertIn(f"alter table public.{table} enable row level security", MIGRATIONS)

    def test_no_client_write_policy(self):
        self.assertNotRegex(MIGRATIONS, r"create\s+policy\s+\w+\s+on\s+public\.[\w]+\s+for\s+(insert|update|delete|all)\s+to\s+(anon|authenticated)")
        self.assertIn("revoke all on all tables in schema public from anon, authenticated", MIGRATIONS)

    def test_publisher_key_persisted_as_hash_only(self):
        sql = (ROOT / "supabase/migrations/202612140001_core.sql").read_text()
        edge = (ROOT / "supabase/functions/admin/index.ts").read_text()
        self.assertIn("key_hash text not null unique", sql)
        self.assertIn("sha256Hex(token)", edge)
        self.assertIn("publisher_key: token", edge)
        self.assertNotRegex(sql, r"publisher_credentials\s*\([^)]*\bkey\s+text")

    def test_admin_auth_precedes_privileged_routes(self):
        edge = (ROOT / "supabase/functions/admin/index.ts").read_text()
        self.assertLess(edge.index("const admin = await adminUser"), edge.index('if (action === "review_application")'))
        self.assertIn('data.user.app_metadata?.role !== "admin"', (ROOT / "supabase/functions/_shared/common.ts").read_text())

    def test_consent_and_article_compliance_are_enforced(self):
        apply = (ROOT / "supabase/functions/apply/index.ts").read_text()
        publisher = (ROOT / "supabase/functions/publisher/index.ts").read_text()
        sql = (ROOT / "supabase/migrations/202612140003_admin_workflows.sql").read_text()
        self.assertIn("b.consent_terms !== true || b.consent_privacy !== true", apply)
        self.assertIn("consent_version !== currentConsentVersion", apply)
        self.assertIn("Compliance attestation is required before review", publisher)
        self.assertIn("cardinality(p.source_urls)=0", sql)

    def test_public_and_publisher_features_exist(self):
        public = (ROOT / "supabase/functions/public-api/index.ts").read_text()
        publisher = (ROOT / "supabase/functions/publisher/index.ts").read_text()
        for marker in ["action === \"react\"", "action === \"impression\"", "action === \"listings\""]:
            self.assertIn(marker, public)
        for marker in ["post_create", "post_submit", "listing_create", "notifications_read", "achievements", "reactions_by_kind"]:
            self.assertIn(marker, publisher)

    def test_secrets_are_environment_configured(self):
        common = (ROOT / "supabase/functions/_shared/common.ts").read_text()
        self.assertIn('Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")', common)
        self.assertIn('Deno.env.get("HASH_PEPPER")', common)
        self.assertNotRegex("\n".join(p.read_text(errors="ignore") for p in ROOT.rglob("*.*") if p.is_file()), r"SUPABASE_SERVICE_ROLE_KEY\s*=\s*['\"][^'\"]{12,}")

if __name__ == "__main__":
    unittest.main(verbosity=2)
