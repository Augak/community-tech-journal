# Common Ground

A work-in-progress community technology publication built by Kastine Augak and intended to be maintained by its community. No sample posts, contributors, sales or analytics are presented as real.

## Current state

The React/Vite frontend includes a responsive homepage, search and categories, theme switching, contribution application, publisher-key sign-in, draft/submission and dashboard screens, marketplace, games, contributor and policy pages, plus an installable PWA shell. Some screens are placeholders, not finished services.

A separate Supabase backend implements application intake, moderation, publisher key hashes, posts, anonymous reaction/impression events, listing data, notifications and achievements. The frontend connects the feed, applications, publisher dashboard and post creation/submission to those functions when configured. There is **no provisioned database or live deployment** yet. Backend functions, migrations and security have not been verified against a live instance. See [backend/README.md](backend/README.md) for setup and API contracts.

## Site tree

- Discover: featured stories, latest stories, categories and search
- Contribute: application and consent
- Publisher: sign in, dashboard and compose
- Marketplace: planned listing experience
- Games: planned games
- People: creator profile
- About: editorial and policy information

Admin functionality is implemented as protected backend endpoints, but no admin interface is wired. Admin pages must remain outside the sitemap and use server-side `noindex` headers when built; hiding a URL is not access control.

## Run locally

Three large source files are stored in a verified recovery bundle due to an upload limit. Restore them first as shown below. See [RESTORE-MISSING-SOURCES.md](RESTORE-MISSING-SOURCES.md).

```sh
python3 restore_missing_sources.py
corepack pnpm install --frozen-lockfile
corepack pnpm run dev
corepack pnpm run build
python3 backend/tests/verify_backend.py
```

Copy `.env.example` to `.env.local`, and set the public Supabase Functions base URL once a backend has been deployed. Never put a service-role key, hash pepper, or admin secret in client environment variables or commit them.

## Before launch

- Provision Supabase, configure admin identity and origin/secrets, deploy and integration-test every function; review RLS and security independently.
- Build a secure admin interface, article detail rendering with sanitization, reader reactions and analytics wiring, and a real sitemap/robots setup.
- Implement real uploads/streaming, email subscriptions, marketplace transactions, games, social sharing, following, rewards and moderation operations in the UI.
- Verify privacy, consent, copyright, ad policies, accessibility, mobile/PWA behavior, and editorial workflows. AdSense approval is not guaranteed.

Offline support is limited to the cached application shell. Live data and publishing need a network.
