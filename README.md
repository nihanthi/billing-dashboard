# Billing Dashboard

A full-stack billing analytics dashboard built with **React + TypeScript** (frontend) and **Node.js + Express + PostgreSQL** (backend). Visualizes account-level usage, billing events, and cost trends — inspired by internal tooling built at AWS.

## Live Demo
> Deploy link here (Vercel + Railway)

## Screenshots
> Add screenshots of the dashboard, drill-down views, and filters here

## Features

- Account-level usage visualization (bar/line charts by service)
- Billing event drilldown — filter by account, date range, service
- Cost trend charts with period-over-period comparison
- Top spending accounts leaderboard
- JWT-protected API — only authenticated users can view billing data
- Responsive layout with dark/light mode

## Tech Stack

### Frontend
| Technology | Purpose |
|-----------|---------|
| React 18 + TypeScript | UI framework |
| Recharts | Billing charts and graphs |
| Redux Toolkit | Global state & async data fetching |
| Axios | HTTP client with JWT interceptors |
| TailwindCSS | Utility-first styling |
| date-fns | Date range formatting |

### Backend
| Technology | Purpose |
|-----------|---------|
| Node.js + Express | REST API |
| PostgreSQL | Billing events storage |
| Prisma ORM | Type-safe database access |
| JWT | Authentication |
| Docker Compose | Local dev environment |

## Architecture

```
React Frontend (Vercel)
        │
        │ HTTPS REST + JWT
        ▼
Node.js/Express API (Railway)
        │
        ├── GET /api/billing/summary      → Aggregated costs by service
        ├── GET /api/billing/events       → Paginated billing events
        ├── GET /api/billing/trends       → Cost over time (daily/weekly)
        └── GET /api/billing/accounts/:id → Per-account breakdown
        │
        ▼
   PostgreSQL (billing_events table)
```

## Quick Start

### 1. Start the backend

```bash
cd backend
cp .env.example .env
docker-compose up -d
npm install
npx prisma migrate dev
npx prisma db seed      # loads sample billing data
npm run dev
```

Backend runs at `http://localhost:3001`

### 2. Start the frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend runs at `http://localhost:5173`

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/billing/summary` | Total cost by service for a date range |
| GET | `/api/billing/events` | Paginated billing events with filters |
| GET | `/api/billing/trends` | Daily cost over time |
| GET | `/api/billing/accounts` | All accounts with total spend |
| GET | `/api/billing/accounts/:id` | Single account breakdown |

### Query Parameters

```
GET /api/billing/summary?from=2024-01-01&to=2024-01-31&accountId=123
GET /api/billing/events?page=0&size=20&service=S3&accountId=123
GET /api/billing/trends?from=2024-01-01&to=2024-01-31&granularity=daily
```

## Database Schema

```sql
-- billing_events
CREATE TABLE billing_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id  VARCHAR(20) NOT NULL,
  service     VARCHAR(100) NOT NULL,
  operation   VARCHAR(100),
  cost_usd    DECIMAL(12, 6) NOT NULL,
  usage_qty   DECIMAL(18, 6),
  usage_unit  VARCHAR(50),
  event_date  DATE NOT NULL,
  region      VARCHAR(20),
  created_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_billing_account ON billing_events(account_id);
CREATE INDEX idx_billing_date ON billing_events(event_date);
CREATE INDEX idx_billing_service ON billing_events(service);
```

## Seed Data

The seed script generates 6 months of realistic billing data across:
- 10 mock AWS accounts
- 8 services (S3, EC2, Lambda, DynamoDB, RDS, CloudFront, SQS, API Gateway)
- Daily granularity with realistic cost distributions

Run: `npx prisma db seed`
