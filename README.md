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
  <img src="docs/images/containers.webp" alt="Containers page: a table with each container's ISO number, type, owner, status, vessel and port" width="100%">
</p>

I build Meridian on my own, from the database schema to the web pages. The core is working: you can
manage a fleet, its ports, its containers and its voyages through a documented API. Container
tracking is next.

## What works today

- **Vessels, ports, containers and voyages:** create, read, update and delete each one through the REST API.
- **Voyages with ordered port calls:** a voyage and all its stops are saved in one request.
- **Checked input:** requests are validated, and a container that points to an unknown vessel or port gets a clear 400 error.
- **Web pages:** four read-only lists, served live from the API.
- **API documentation:** generated with OpenAPI, at `/docs`.
- **Tests and CI:** 22 unit tests on the service layer. Every pull request is linted, tested and built.

## What comes next

| Step | Status |
|---|---|
| Container tracking: movement history and current position | Next |
| Detail pages, live map and a public "track my container" page | Planned |
| Certificate and survey expiry alerts | Planned |
| CO₂ estimates per voyage and per container | Planned |
| Login, roles and separate data for each carrier | Planned |

The full plan is in [`ROADMAP.md`](ROADMAP.md), and finished work is in [`CHANGELOG.md`](CHANGELOG.md).

## Tech stack

| Layer | In use |
|---|---|
| API | TypeScript, NestJS, OpenAPI |
| Database | PostgreSQL 16, Prisma |
| Web | Next.js, React, Tailwind CSS |
| Tests | Jest |
| Tooling | npm workspaces, Docker Compose, GitHub Actions |

PostGIS and Redis already start with Docker Compose, ready for the map and the scheduled alerts.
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
npm run dev
```

| | Address |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:3001 |
| API documentation | http://localhost:3001/docs |

Prefer not to use a terminal? Double-click `Launch Meridian` (`.command` on macOS, `.bat` on Windows).
It does the setup the first time, then starts the app.

Run the tests with `npm test`.

## Project structure

```
apps/api          NestJS API: one module each for vessels, ports, containers and voyages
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
