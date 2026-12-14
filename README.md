<div align="center">

# Common Ground

### Technology, by people.

A community-maintained publication for thoughtful technology writing and useful digital work.

[![Status](https://img.shields.io/badge/status-work_in_progress-f59e0b?style=for-the-badge)](README.md)
[![Frontend](https://img.shields.io/badge/frontend-React_18-61dafb?style=for-the-badge&logo=react&logoColor=000000)](package.json)
[![Build](https://img.shields.io/badge/build-Vite-646cff?style=for-the-badge&logo=vite&logoColor=ffffff)](vite.config.js)
[![Backend](https://img.shields.io/badge/backend-Supabase-3ecf8e?style=for-the-badge&logo=supabase&logoColor=ffffff)](backend/README.md)

**Discover** · **Contribute** · **Publish** · **Build community**

</div>

---

> [!IMPORTANT]
> **No sample content is presented as real.** This project is not provisioned with a live database or deployed to a public environment. Backend migrations and security require independent verification against a real Supabase instance.

## 🧭 Project overview

**Common Ground** is an early-stage platform for:

- publishing considered technology stories;
- welcoming approved community contributors;
- reviewing submissions before publication;
- providing lightweight anonymous reader engagement;
- supporting marketplace, community, and gamified experiences as the platform grows.

The project is being built by **Kastine Augak** for a community-first publication model.

## 🧱 What is included

| | Area | What exists today |
|:---:|---|---|
| 🎨 | **Frontend** | React/Vite UI with discovery, search, categories, theme switching, applications, publisher dashboards, compose screens, and PWA setup |
| 🛡️ | **Content moderation** | Supabase functions and database workflows for applications, post review, listings, and publisher credentials |
| ✍️ | **Publishing** | Draft and submission flows with source URLs and compliance attestation |
| 💬 | **Engagement** | Anonymous reactions, daily impression deduplication, and publisher analytics |
| 🏆 | **Community** | Notifications, achievements, contributor profiles, and planned marketplace and game experiences |

The frontend connects the feed, applications, publisher dashboard, and post creation/submission to the backend when configured. Several screens remain placeholders rather than finished services.

## 🗺️ Site map

| Destination | Purpose |
|---|---|
| **Discover** | Featured and latest stories, categories, and search |
| **Contribute** | Community application and consent flow |
| **Publisher** | Key sign-in, dashboard, and post composition |
| **Marketplace** | Planned community listing experience |
| **Games** | Planned community games |
| **People** | Contributor profile experience |
| **About** | Editorial and policy information |

> [!CAUTION]
> Admin functionality exists only as protected backend endpoints. A secure admin interface is not wired into the frontend. Admin URLs must remain outside the sitemap and use server-side `noindex` headers; hiding a URL is not access control.

## 🏗️ Architecture

```text
React / Vite frontend
        │
        ▼
Supabase Edge Functions
        │
        ├── public-api  ── published posts, listings, reactions
        ├── apply       ── contributor applications
        ├── publisher   ── drafts, submissions, dashboard
        └── admin       ── moderation and credential management
        │
        ▼
Postgres with RLS, migrations, audit trails, and private RPCs
```

Backend setup, environment variables, API contracts, and security notes are documented in [backend/README.md](backend/README.md).

## 🚀 Run locally

Three large source files are stored in a verified recovery bundle because of an upload limit. Restore them first, then install and run the project.

See [RESTORE-MISSING-SOURCES.md](RESTORE-MISSING-SOURCES.md) for recovery details.

```sh
# Restore the archived frontend sources
python3 restore_missing_sources.py

# Install and start the frontend
corepack pnpm install --frozen-lockfile
corepack pnpm run dev

# Build and run repository guardrails
corepack pnpm run build
python3 backend/tests/verify_backend.py
```

Copy `.env.example` to `.env.local`, then set the public Supabase Functions base URL after deploying a backend.

```dotenv
VITE_API_BASE_URL=https://YOUR_PROJECT.supabase.co/functions/v1
```

> [!WARNING]
> Never commit or expose a service-role key, hash pepper, or admin secret in client environment variables. The public frontend environment should contain only the public Functions base URL.

## ✅ Before launch

- [ ] Provision Supabase and configure trusted admin identities, origins, and secrets.
- [ ] Deploy and integration-test every Edge Function.
- [ ] Independently review RLS policies and all authorization paths.
- [ ] Build a secure admin interface and sanitised article rendering.
- [ ] Wire reader reactions and analytics into a complete experience.
- [ ] Implement real sitemap and robots configuration.
- [ ] Add uploads or streaming, subscriptions, marketplace transactions, games, sharing, following, and moderation operations.
- [ ] Complete privacy, consent, copyright, ad, accessibility, PWA, mobile, and editorial reviews.

Offline support is limited to the cached application shell. Live data, publishing, and moderation require a network connection.

---

<div align="center">

**Common Ground** · Community technology publishing

</div>
