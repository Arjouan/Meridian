<p align="center">
  <img src="assets/logo-icon.svg" width="88" alt="Meridian logo">
</p>

<h1 align="center">Meridian</h1>

<p align="center">
  A vessel, container and voyage management system for small and regional shipping carriers.
</p>

<p align="center">
  <a href="https://github.com/Arjouan/Meridian/actions/workflows/ci.yml"><img src="https://github.com/Arjouan/Meridian/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
</p>

<p align="center">
  <a href="https://arjouan.github.io/Meridian/">Try the read-only demo</a>, with sample data.
</p>

<p align="center">
  <img src="docs/images/overview.webp" alt="Operations overview in the work view: one late ship in red, the next arrivals, the ships at sea and a map" width="100%">
</p>

I build Meridian on my own, from the database schema to the web pages. You can run a small fleet with
it today: sign in, plan voyages, record arrivals and departures, manage containers, and see what is
late. Container tracking is next.

## Where the project is

| Phase | Status |
|---|---|
| 0. Foundations and tooling | Done |
| 1. Vessels, ports and containers | Done |
| 2. Voyages and container tracking | In progress: voyages done, tracking next |
| 3. Web pages and map | In progress: pages and fleet map done, public tracking page left |
| 4. Certificates and expiry alerts | Not started |
| 5. CO₂ estimates | Not started |
| 6. Dashboards, accounts and separate carriers | In progress: overview, accounts, roles and change history done |
| 7. Hosting and final polish | In progress: read-only demo online, the full app is not hosted yet |

## What works today

- **Vessels, ports, containers and voyages:** create, read, update and delete each one through the REST API.
- **Voyages with ordered port calls:** a voyage and all its stops are saved in one request.
- **Checked input:** requests are validated, and a container that points to an unknown vessel or port gets a clear 400 error.
- **Accounts and roles:** everyone signs in. A viewer sees everything, an editor also adds and changes records, a manager also deletes them, and an administrator also manages accounts. The API checks every request.
- **Two looks:** the chart view is a nautical chart, the work view is plain and dense, with ships as arrows and red only for late ones. A button in the top bar switches between them, and each device remembers its choice. The app opens in the work view, and the demo's first page lets you open either.
- **Change history:** each vessel, container, voyage and port shows who changed what and when, also after it is deleted.
- **Operations overview:** the first screen shows what is late, arriving next and at sea. It refreshes every minute, and keeps the last data on screen if the connection drops.
- **Web pages:** a world map of the fleet that moves, zooms and has a date slider, and a list and a detail page for each kind of record. They are served live from the API. Every record can be added, edited and deleted on the web.
- **Finding records:** search, filter and sort every list. `CSQU 305438 3` finds CSQU3054383, and the page address keeps the search, so it can be shared.
- **Managing containers:** add, edit and delete containers on the web, and update a status, vessel or port in a few taps. A likely typing mistake in a container number gets a warning.
- **Managing vessels and ports:** a ship or port that a voyage or container still uses cannot be deleted. Positions can be typed as `51.95` or `51°57′ N`.
- **Planning voyages:** add, edit, cancel and delete voyages with their port calls. Recorded times are kept when a plan changes, and two people editing the same voyage cannot undo each other's work.
- **Recording arrivals and departures:** enter, correct or remove an actual time on the voyage page. The voyage's status follows.
- **API documentation:** generated with OpenAPI, at `/docs`.
- **Tests and CI:** unit tests on the API's service layer and on the overview's rules. Every pull request is linted, tested and built.

<p align="center">
  <img src="docs/images/fleet-map.webp" alt="Fleet map in the chart view: ships drawn on their routes between Rotterdam, Le Havre and Singapore, a list of voyages and a date slider" width="100%">
</p>

## What comes next

1. **Container tracking:** the movement history of each container, and its current position worked out from it.
2. **Public "track my container" page:** for a carrier's customers, without an account.
3. **Host the full app:** with browser tests that run on every change.
4. **Certificate and survey expiry alerts.**
5. **CO₂ estimates** per voyage and per container.
6. **Separate data for each carrier.**

Ship positions on the map are estimated from the port call dates. Live positions (AIS) come later.

The full plan is in [`ROADMAP.md`](ROADMAP.md), and finished work is in [`CHANGELOG.md`](CHANGELOG.md).

## Tech stack

| Layer | In use |
|---|---|
| API | TypeScript, NestJS, OpenAPI |
| Database | PostgreSQL 16, Prisma |
| Web | Next.js, React, Tailwind CSS |
| Tests | Jest |
| Tooling | npm workspaces, Docker Compose, GitHub Actions |

PostGIS and Redis already start with Docker Compose, ready for tracking and the scheduled alerts.
The app doesn't use them yet.

## Run it locally

You need [Node.js](https://nodejs.org) 20 or later, [Docker](https://www.docker.com/products/docker-desktop/) and [Git](https://git-scm.com).

```bash
git clone https://github.com/Arjouan/Meridian.git
cd Meridian
cp .env.example .env
docker compose up -d
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run admin
npm run dev
```

`npm run admin` creates the first administrator and shows a temporary password. Run it again with the same
email if nobody can sign in any more.

| | Address |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:3001 |
| API documentation | http://localhost:3001/docs |

Prefer not to use a terminal? Double-click `Launch Meridian` (`.command` on macOS, `.bat` on Windows).
It does the setup the first time, asks for the first administrator in its window, then starts the app.

Run the tests with `npm test`.

## Project structure

```
apps/api          NestJS API: one module each for vessels, ports, containers and voyages, plus accounts and history
apps/web          Next.js pages
packages/shared   Shared TypeScript types
prisma            Database schema, migrations and sample data
docs              Architecture, setup and workflow guides
```

## Why I'm building it

Shipping moves most of what we buy, and a lot of complexity hides behind "the ship arrives
Tuesday": where each container is, which certificates are about to expire, how much CO₂ a voyage
emits. Large carriers have expensive software for this. I want to see how far a small, open and
self-hosted system can go.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how the parts connect, and why each technology was chosen
- [Installation](INSTALL.md) and [getting started](docs/GETTING_STARTED.md)
- [Development workflow](docs/DEV-WORKFLOW.md) and [contributing](CONTRIBUTING.md)
- [Market study](docs/MARKET-STUDY.md): market size, competitors and sources

## License

[AGPL-3.0](LICENSE). You can use, study, change and self-host Meridian freely. If you run a modified
version as a network service, you must share its source under the same license. The copyright
holder may also offer commercial licenses.
