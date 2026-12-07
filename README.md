# Cosmetics Parser

Track cosmetics prices across **Eva**, **Notino** and **Makeup**, keep their price history, and get alerted on Telegram when the price drops or an item comes back in stock.

![Landing preview](landing-preview.png)

> **Live demo** — [maklevia.github.io/cosmetics-parser-landing](https://maklevia.github.io/cosmetics-parser-landing/)

## What it does

Cosmetics Parser lets you paste a product link from one of the supported stores and instantly turns it into a saved product with its price, photo and stock status. It then keeps watching that product for you.

**Core features**

- **Parse by link** — paste a link from Eva, Notino or Makeup and get the product's name, brand, price, image and stock status.
- **Variant support** — when a product has multiple variants (e.g. perfume sizes), pick the exact one you care about before saving.
- **Personal collection** — save products and compare the same item side by side across stores.
- **Price history** — every re-parse records a snapshot, so you can see how the price moved over time.
- **Price-drop & restock alerts** — get notified in-app and on Telegram when a tracked item gets cheaper or comes back in stock.
- **Telegram bot** — connect your account and receive alerts directly in Telegram.
- **Custom records** — manually override a parsed store record or add your own custom link when the parser can't match a product.
- **Light / dark theme** and fully localized UI.

## Tech stack

| Layer     | Stack |
| --------- | ----- |
| Frontend  | React 19, TypeScript, Vite, Chakra UI, React Router |
| API       | Node.js, Express 5, TypeScript, TypeORM, PostgreSQL |
| Scraping  | got-scraping, Cheerio |
| Bot       | Telegraf |
| Auth      | JWT (access + refresh tokens in httpOnly cookies), bcrypt |
| Scheduling| node-cron |
| Infra     | Docker Compose, Nginx |

## Architecture

A single npm-workspaces monorepo with three services that talk to one Postgres database:

```
┌─────────────┐    HTTPS     ┌─────────────┐
│   Frontend  │ ───────────▶ │     API     │ ──── Postgres
│  (React)    │              │  (Express)  │
└─────────────┘              └──────┬──────┘
                                    │ cron: daily re-parse,
                                    │       weekly discovery,
                                    │       notification dispatch
                                    │
                             ┌──────▼──────┐
                             │ Telegram bot │ ───▶ your Telegram
                             └─────────────┘
```

- **API** exposes auth, product, collection, notification and channel routes, runs the scrapers, and schedules background jobs.
- **Frontend** is the SPA users interact with (collection, product details, profile, notifications).
- **Telegram bot** connects a user's Telegram account and delivers price-drop / restock alerts.

## Project structure

```
cosmetics-parser/
├── api/            # Express API, scrapers, cron jobs, TypeORM entities
│   └── src/
│       ├── modules/    # auth, product, collection, notification, channel, user
│       ├── parsers/    # Eva, Notino, Makeup parsers + orchestrator
│       ├── gateways/   # notification delivery (Telegram)
│       ├── cron/       # scheduled jobs
│       └── migrations/
├── frontend/       # React SPA
│   └── src/modules/    # auth, collection, profile
├── telegram-bot/   # Telegraf bot
├── landing/        # static landing page (GitHub Pages)
├── docker-files/   # Dockerfiles + nginx config
└── docker-compose.yml
```

## Getting started

### With Docker (recommended)

```bash
# 1. Configure environment
cp .env.example .env   # then fill in real values

# 2. Start the full stack
docker compose up --build
```

The services come up at:

| Service      | URL |
| ------------ | --- |
| Frontend     | http://localhost:5173 |
| API          | http://localhost:3001 |
| Health check | http://localhost:3001/health |

For local development with hot reload:

```bash
docker compose -f docker-compose.dev.yml up
```

### Without Docker

```bash
npm install
cp .env.example .env   # fill in real values

# 1. Start the API (requires a running Postgres)
npm run dev --workspace=api

# 2. Start the frontend (in another terminal)
npm run dev --workspace=frontend

# 3. Start the Telegram bot (optional)
npm run dev --workspace=telegram-bot
```

## Environment variables

Copy `.env.example` to `.env` and fill in the values. The important ones:

| Variable | Description |
| -------- | ----------- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Postgres connection |
| `API_PORT` | API port (default `3001`) |
| `FE_ORIGIN` | Frontend origin allowed by CORS |
| `LANDING_ORIGIN` | Landing page origin allowed by CORS |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | JWT signing secrets (generate with `openssl rand -hex 32`) |
| `API_ORIGIN` | API origin baked into the frontend at build time |
| `API_KEY` | Shared secret for the bot → API channel routes |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_LINK` | Telegram bot credentials |

See `.env.example` for the full list with comments.

## Background jobs

Scheduled with `node-cron` (timezone `Europe/Kyiv`):

- **Daily 07:00** — re-parse all products in users' collections to refresh prices and stock.
- **Saturday 13:00** — weekly discovery of the same product in stores where it's missing.
- **Daily 11:00** — dispatch pending price-drop and restock notifications.
- **Sunday 13:00** — clean up stale channel tokens and old records.

## Landing page

The static landing page in [`landing/`](landing/) is served by GitHub Pages independently of the app. It checks the API `/health` endpoint and enables the demo button only while the demo is reachable. See [`landing/README.md`](landing/README.md) for details.
