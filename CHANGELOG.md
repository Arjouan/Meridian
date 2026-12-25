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

- **Fleet map:** `/map` shows every voyage on one chart. A date slider, with play and pause, moves each ship to
  its estimated position from the port call dates (actual dates when known, else planned). Three
  current sample voyages were added, and the two past ones are now completed.

- **Detail pages** for each vessel, port, container and voyage, linked from the lists and the map. They show
  the main facts first, exact times in UTC, delays when actual dates are known, and when the data was read.

- **Operations overview:** the app now opens on what is late, arriving next and at sea. Late means at least an
  hour behind plan, or an arrival or departure that nobody recorded. The rules are in
  `apps/web/lib/operations.ts`, with 12 unit tests (`npm test` now covers the web app too). The page
  refreshes every minute and says when the connection is lost. The scrolling voyage is now the home
  page of the public demo only, and the demo's date is fixed to match its sample voyages.
- **Record arrivals and departures:** a button on the voyage page saves an actual time in UTC, corrects one or
  removes it. It uses a new endpoint, `PATCH /voyages/:id/port-calls/:callId`, which changes one port call and
  nothing else. Times must be in the past and in the order of the voyage. The voyage's status follows: the first
  departure starts it, and arriving at the last port completes it.
- **Container forms:** add, edit and delete containers on the web, with a quick update for the status, vessel
  and port. Only the fields that changed are sent, so two people can edit the same container. The form warns
  when the check digit of a container number is wrong (ISO 6346), or when the status does not fit the place.
- **Voyage forms:** add, edit, cancel and delete voyages on the web, with their port calls in order and planned
  times in UTC. The form warns when the ship is already on another voyage, or when dates are missing.
- **Accounts and roles:** viewer, editor, manager and administrator, checked by the API on every request. New
  routes are closed by default. Administrators add accounts, reset passwords and switch accounts off on the web.
  `npm run admin` creates the first one. Needs the migration `20261225120000_add_accounts`.
- **Work view:** a second look for the whole app, with small titles, dense tables, statuses in colour and ships as
  arrows. Red is only used for problems. The app opens in it, and the demo in
  the chart view. The button in the top bar switches, and the browser remembers it. The
  demo's first page opens either one. The
  map's list now also says how late each voyage is, in both looks.
- **Change history:** every record's page shows who added, changed or deleted it, when, and the values before
  and after. A change and its line are saved in one transaction. `GET /<records>/:id/history` gives the latest
  200. Needs the migration `20261225180000_add_change_history`.
- **World map:** drag, pinch, scroll or use the keyboard to move and zoom the fleet map. It continues past 180°,
  and voyages across the Pacific go the short way.
- **Search, filters and sorting** on the four lists. The page address keeps them, so they survive opening a
  record and coming back. Long lists show 100 rows at a time.
- **Vessel and port forms:** add, edit and delete vessels and ports on the web. The form warns about a wrong last
  digit in an IMO number, and reads positions as decimals or as degrees and minutes.
- The API now checks the format of IMO numbers, LOCODEs, flags and country codes (400).
- The port page also lists cancelled voyages, with their status.
- **Logo:** the course line is now magenta, as on nautical charts, and the name is set in Sora to match the app.
  The brand guide follows, with a lighter rose for dark backgrounds. The wave is also the browser tab icon.
- The API now refuses container numbers that are not 4 letters and 7 digits (400).

### Fixed
- Deleting a vessel or port that is still in use is refused (409) and says what uses it. Before, it gave a 500
  with voyages, and with containers it silently cleared where they were.
- An IMO number or LOCODE that already exists gives a clear 409 error instead of a 500.
- A voyage reference that already exists gives a clear 409 error instead of a 500. Planned times out of order and
  repeated sequences are refused (400).
- Adding a container number that already exists gives a clear 409 error instead of a 500.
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
- Browsers reach the API through the web app, under `/api`. The API no longer accepts requests from other
  websites (CORS is off).
- `PATCH /voyages/:id` with `portCalls` now changes the calls sent with their `id` in place, instead of deleting
  and creating the whole list. It refuses to remove a call with recorded times (400). Send `updatedAt` to be told
  (409) when someone else changed the voyage first.
- The home page describes what works today instead of the Phase 0 skeleton.
- **New web design:** the app now looks like a nautical chart. Scrolling the public demo's home page sails a
  ship along a voyage, and the four list pages share one layout that also works on phones. Known sea
  routes live in `apps/web/lib/course.ts`; other port pairs are drawn as direct lines.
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
