<div align="center">

<img src="public/favicon.svg" width="48" alt="Common Ground mark">

# Common Ground
### Technology, by people.

A community-maintained publication for thoughtful technology writing and useful digital work.

**Discover** · **Contribute** · **Publish** · **Build community**

</div>

<div align="center">
<img src="docs/brand/common-ground-banner.svg" alt="Common Ground editorial banner in its ink, warm paper, and lime palette" width="100%">
</div>

---

> [!IMPORTANT]
> **This is an early-stage project, not a live publication.** No sample content is presented as real. The repository is not provisioned with a live database or public deployment. Backend migrations, authorization and security still need independent verification against a real Supabase project.

## 🧭 Start here

| If you want to… | Go to… |
|---|---|
| Run the frontend locally | [Local setup](#-run-locally) — restore the archived source files first | 
| Understand the backend | [Backend guide](backend/README.md) — setup, environment, API contracts and security notes |
| Restore the original source files | [Recovery instructions](RESTORE-MISSING-SOURCES.md) |
| See what is real versus planned | [Project boundaries](#-project-boundaries) |

## 🌱 The idea

**Common Ground** is being built by **Kastine Augak** as a community-first technology publication: a place for considered stories, useful digital work and contributors to share their expertise. The project aims to welcome contributors while keeping review and publication intentional.

The product direction includes a community marketplace and gamified experiences, but those are not all finished services. This README distinguishes work represented in the code from work that remains planned or needs production validation.

## ✨ What the repository contains

| Area | Present in the project | Important boundary |
|---|---|---|
| 🎨 **Frontend** | React/Vite experience with discovery, search, categories, theme switching, contributor applications, publisher dashboards, compose screens and PWA setup | The frontend is not a deployed service; some screens remain placeholders. |
| ✍️ **Editorial flow** | Draft and submission flows, source URLs and compliance attestation | Submission depends on a configured backend and moderation workflow. |
| 🛡️ **Review and credentials** | Supabase Edge Functions and database workflows for applications, post review, listings and publisher credentials | A live Supabase project, trusted admin identity, deployment and security review are not included. |
| 💬 **Reader engagement** | Anonymous reactions, daily impression deduplication and publisher analytics | Network/user-agent deduplication is an approximation, not person-level analytics. |
| 🏆 **Community direction** | Notifications, achievements and contributor profiles appear in the project; marketplace and game experiences are part of the roadmap | Do not treat roadmap items or incomplete screens as shipped services. |

### 🗺️ Product map

| Destination | Intended use | Current note |
|---|---|---|
| **Discover** | Featured/latest stories, categories and search | Requires published content and configured data services. |
| **Contribute** | Community application and consent flow | Backend handles review; it does not send email. |
| **Publisher** | Key sign-in, dashboard and post composition | Publisher credentials are issued after admin approval. |
| **Marketplace** | Community listings | Still needs a complete, validated user experience. |
| **Games** | Community games | Planned experience. |
| **People** | Contributor profiles | In progress. |
| **About** | Editorial and policy information | Content and policy review needed before launch. |

> [!CAUTION]
> Admin functionality exists as protected backend endpoints, but a secure admin interface is not wired into the frontend. Keep admin URLs out of the sitemap and use server-side `noindex` headers where applicable; hiding a URL is not access control.

## 🏗️ How it fits together

```text
React / Vite frontend
        │
        ▼
Supabase Edge Functions
        ├── public-api  ── published posts, listings, reactions
        ├── apply       ── contributor applications
        ├── publisher   ── drafts, submissions, dashboard
        └── admin       ── moderation and credential management
        │
        ▼
Postgres with RLS, migrations, audit trails and private RPCs
```

The [backend README](backend/README.md) is the source for the detailed setup, function contracts, secret configuration and security notes. It documents the intended Supabase/Postgres architecture; those controls still need to be tested in the actual deployment environment.

## 🚀 Run locally

Three large frontend source files are stored in a verified recovery bundle because of an upload limit. Restore them from the repository root before installing dependencies. See [RESTORE-MISSING-SOURCES.md](RESTORE-MISSING-SOURCES.md) for the archive and integrity-check details.

```sh
# Restore archived frontend sources
python3 restore_missing_sources.py

# Install dependencies and start Vite
corepack pnpm install --frozen-lockfile
corepack pnpm run dev

# Build the frontend and run the backend guardrails
corepack pnpm run build
python3 backend/tests/verify_backend.py
```

Copy `.env.example` to `.env.local`, then set the public Supabase Functions base URL after deploying/configuring the backend:

```dotenv
VITE_API_BASE_URL=https://YOUR_PROJECT.supabase.co/functions/v1
```

> [!WARNING]
> Never commit or expose a service-role key, hash pepper or admin secret in client environment variables. The public frontend needs only the public Functions base URL. Backend secrets belong in the trusted server/Edge Function environment; see [backend setup](backend/README.md).

## 🔒 Project boundaries

- This checkout is not provisioned with a live database or public deployment. Do not infer launch readiness from a successful local build.
- Backend migrations and security need independent validation against a real Supabase instance. Review RLS policies, admin authorization and Edge Function secrets before any public use.
- The admin endpoints are not an admin UI. A hidden route is not a security control.
- Article rendering must sanitize Markdown-derived HTML; escape user-supplied names, descriptions and notes, and keep source links visible.
- Offline support is limited to the cached application shell. Live data, publishing and moderation require a network connection.
- The project still needs a complete privacy, consent, copyright, accessibility, PWA, mobile and editorial review before launch.

### Before a real launch

- [ ] Provision Supabase and configure trusted admin identities, allowed origins and secrets.
- [ ] Deploy and integration-test every Edge Function.
- [ ] Independently review RLS policies and all authorization paths.
- [ ] Build a secure admin interface and sanitised article rendering.
- [ ] Complete the reader reactions and analytics experience.
- [ ] Implement and verify sitemap and robots configuration.
- [ ] Finish uploads or streaming, subscriptions, marketplace transactions, games, sharing, following and moderation operations.
- [ ] Complete privacy, consent, copyright, ad, accessibility, PWA, mobile and editorial reviews.

## 🧰 Repository map

| Path | Purpose |
|---|---|
| `src/`, `public/` | Frontend application and static assets |
| `backend/` | Supabase functions, migrations, tests and backend guide |
| `recovery/source-data/` | Compressed, encoded source-file recovery archive |
| `restore_missing_sources.py` | Verifies archived byte counts and SHA-256 before writing recovered files |
| `.env.example` | Public frontend API-base placeholder; no secrets |
| `RESTORE-MISSING-SOURCES.md` | Recovery steps and archive notes |

---

<div align="center">

**Common Ground** · Community technology publishing

*Good technology writing starts with people.*

</div>
