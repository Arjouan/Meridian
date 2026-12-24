# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project aims to follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Repository foundations: `README`, `.gitignore`, `.env.example`, `ROADMAP.md`, `CHANGELOG.md`, `LICENSE` (AGPL-3.0).
- Candidate brand identities under `brand/`: VMS, PortFlow, Meridian (shared design system).
- Documentation: `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md`, `docs/GETTING_STARTED.md`, launch plan.
- Monorepo scaffold (npm workspaces): root config, `tsconfig.base.json`, Prettier/EditorConfig.
- Local infrastructure: `docker-compose.yml` (PostgreSQL/PostGIS + Redis) and DB init script.
- Database schema (`prisma/schema.prisma`): Vessel, Port, Container models + enums.
- **API** (`apps/api`): NestJS skeleton with Prisma module and a `/health` endpoint + Swagger at `/docs`.
- **Web** (`apps/web`): Next.js + Tailwind skeleton with a branded landing page.
- **Shared** (`packages/shared`): shared domain TypeScript types.
- CI: GitHub Actions workflow and a pull-request template.
- Onboarding: `INSTALL.md`, `docs/LEARNING.md`, `docs/EXERCISES.md`, `CONTRIBUTING.md`.
- Cross-platform scripts in `scripts/` (setup, build, dev — PowerShell + Bash).

- Initial database migration (`prisma/migrations/20260704232440_init`) + `migration_lock.toml`.
- **Vessels feature (reference vertical slice):** DTOs + validation, `VesselsService`,
  `VesselsController` (full CRUD), `VesselsModule`; global `ValidationPipe`.
- Seed script (`prisma/seed.ts`) with sample vessels; `npm run db:seed`.
- Frontend `/vessels` page (Next.js) listing vessels from the API; link from the home page.
- `docs/YOUR-TURN.md` — guide to replicate the slice for Ports & Containers.
- First unit test (`vessels.service.spec.ts`) with Jest + ts-jest; `npm test` wired up.
- `docs/DEV-WORKFLOW.md` — detailed dev/test/compile guide incl. a "resuming after a break" section.
- `START-HERE.md` — 30-second orientation for returning to (or starting) the project.
- ESLint configured for both apps (`npm run lint`); CI now runs lint + test + build.
- `docs/GIT-GUIDE.md` — Git/GitHub good-habits guide (branching, commit format, pushing, PRs).
- `docs/MARKET-STUDY.md` — evidence-based market study (size, drivers, competitors, impact, sources).
- Double-click launchers at the repo root (`.command` for macOS/Linux, `.bat` for Windows):
  `Launch Meridian` (starts DB/cache, runs first-time setup automatically if needed, opens the
  browser), `Rebuild Meridian` (Prisma generate + full production build), and `Stop Meridian`
  (stops the DB/cache containers).
- **Ports feature:** full CRUD API (`apps/api/src/ports/`) with lat/lng range validation, 3 seeded
  ports, and a `/ports` page linked from the home page.
- **Containers feature:** full CRUD API (`apps/api/src/containers/`) with enum validation and the
  related vessel/port included in responses, 4 seeded containers, and a `/containers` page linked
  from the home page.
- Unit tests for `PortsService` and `ContainersService` (mocked Prisma), including the 400 checks
  for unknown vessel/port ids; the API suite now has 14 tests.
- **Voyages feature:** `Voyage` and `PortCall` models, full CRUD API (`apps/api/src/voyages/`) with
  ordered port calls created/replaced in one request, 2 seeded voyages, a `/voyages` page linked
  from the home page, and 8 unit tests for `VoyagesService` (API suite: 22 tests).

### Fixed
- Creating or updating a container with an unknown `vesselId` or `currentPortId` now returns a 400
  with a clear message instead of a 500.

### Verified
- Full monorepo builds cleanly in a Node 20 container: `npm install` + `prisma generate` +
  `nest build` (API) + `next build` (web) all succeed.
- Database verified end-to-end: PostGIS container starts healthy, the migration applies, and the
  `Vessel`, `Port`, `Container` tables are created (PostGIS extension confirmed).
- On a fresh machine (no Docker/Colima installed): installed Colima + docker/docker-compose via
  Homebrew, ran `Launch Meridian.command` end-to-end (DB up, migrate, seed, API + web dev servers),
  confirmed `/health`, `/vessels`, `/docs`, and the web app all respond correctly, `npm test`
  passes, and `Rebuild Meridian.command` builds cleanly alongside the running dev servers.
- **Public demo:** `npm run build:demo --workspace @app/web` builds the web app as static pages with the sample
  data (`prisma/sample-data.ts`, shared with the seed). `demo.yml` publishes it on GitHub Pages.

### Changed
- The home page describes what works today instead of the Phase 0 skeleton.
- Finalized the project identity: **Meridian**, tagline "Vessel Management System" (VMS),
  combining the Meridian name with the VMS wave/pennant logo mark. Updated `brand/meridian/`,
  `README.md`, `START-HERE.md`, and the web app's title/heading accordingly. Archived the
  PortFlow candidate and the earlier Meridian globe concept under `docs/brand-exploration/`.

---

<!--
How to keep this file (the habit):
- Add a bullet under [Unreleased] whenever you finish something meaningful.
- Group entries under: Added, Changed, Fixed, Removed, Security.
- When you cut a release, replace [Unreleased] with a version + date, e.g.:
    ## [0.1.0] - 2026-08-01
  and start a fresh [Unreleased] section above it.
-->
