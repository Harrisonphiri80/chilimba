# Chilimba

Web app for rotating savings groups (chilimba / ROSCA): groups, members, contributions, late-payment penalties,
an open ledger, a group account and a payout calendar. Interface in Russian and English.

**Stack:** React + Vite + react-router-dom + react-i18next · Node.js + Express (REST API) · PostgreSQL · Docker · GitHub Actions.

## Run with Docker (easiest)

```bash
docker compose up --build
```

- App: http://localhost:8080
- API: http://localhost:4000/api/health

The database schema is created automatically from `backend/db/schema.sql` on the first start.
To load demo users and a demo group (password for all: `password123`, admin: `anna@example.com`):

```bash
docker compose exec backend node db/seed.js
```

## Run for development

```bash
# 1) database
docker compose up db -d
# 2) backend  (http://localhost:4000)
cd backend && npm install && npm run dev
# 3) frontend (http://localhost:5173, /api is proxied to the backend)
cd frontend && npm install && npm run dev
```

Copy `.env.example` to `backend/.env` if you want other settings. To demo late payments without waiting,
start the backend with `FAKE_TODAY=2026-12-20` (any date, YYYY-MM-DD).

## Try the full flow

1. Register (or log in as `anna@example.com`) and **create a group**.
2. Other users register and **join with the invite code**; the admin approves them on the *Members* page.
3. The admin presses **Start the group** (optionally with a random draw of the payout order): cycles and due dates are built.
4. Each member opens the group and presses **Pay**. The server calculates the amount and the penalty.
   In test mode press **Confirm payment (test)**. Cash payments are confirmed by the admin.
5. When everyone has paid, the admin presses **Confirm payout**. Check *Ledger* and *Group account*.

## Project structure

```
backend/
  db/schema.sql            9 tables, append-only ledger trigger
  db/seed.js               demo data
  src/routes/              auth, groups (members, cycles, ledger, account), payments, calculator
  src/services/access.js   membership and admin checks
  src/providers/           payment providers: mock (test) and a yoomoney stub
  src/utils/money.js       pure calculation functions (pot, penalty, fee, schedule, trust score)
  test/money.test.js       unit tests (npm test)
frontend/
  src/pages/               Welcome, Groups, CreateGroup, GroupDetails, Members, Ledger, Account, Payment, Calculator, Settings, NotFound
  src/components/          Header, Layout, ProtectedRoute, Loader, ErrorMessage, EmptyState, StatusBadge, RotationRing ...
  src/hooks/useFetch.js    loading / error / data state for every page
  src/i18n/                ru.json, en.json
  src/utils/               format.js, money.js (same rules as the server)
```

## Routes (frontend)

`/welcome` · `/calculator` · `/groups` · `/groups/new` · `/groups/:groupId` · `/groups/:groupId/members` ·
`/groups/:groupId/ledger` · `/groups/:groupId/account` · `/groups/:groupId/cycles/:cycleId/payment` · `/settings` · `*` (404)

## REST API

| Method and path | What it does |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login`, `GET/PATCH /api/auth/me` | accounts, JWT |
| `GET /api/groups`, `POST /api/groups` | my groups, create a group |
| `POST /api/groups/join` | join with an invite code (admin approves) |
| `GET /api/groups/:id` | group, my role, invite code (admin), current cycle |
| `GET /api/groups/:id/members` | members with trust score |
| `POST /api/groups/:id/invitations` | invitation code for a contact (admin) |
| `POST /api/groups/:id/members/:memberId/approve` or `/reject` | decide on a request (admin) |
| `POST /api/groups/:id/start` | build the payout order and cycle schedule (admin) |
| `GET /api/groups/:id/cycles`, `GET /api/groups/:id/cycles/:cycleId` | cycles; members' statuses in a cycle |
| `POST /api/groups/:groupId/cycles/:cycleId/payments` | pay a contribution (header `Idempotency-Key`) |
| `POST /api/payments/webhook` | gateway notification, marks a payment as paid |
| `POST /api/payments/:id/simulate` | test mode only |
| `POST /api/groups/:groupId/payments/:paymentId/confirm` | admin confirms a cash payment |
| `POST /api/groups/:groupId/cycles/:cycleId/payout` | admin confirms the payout |
| `GET /api/groups/:id/ledger`, `GET /api/groups/:id/account` | open ledger, wallet and payout figures |
| `GET /api/calculator` | public calculator |

## Calculation rules (backend/src/utils/money.js)

- Money is an integer number of kopecks. Rates are in basis points (100 bp = 1 %).
- Pot = contribution × members. Fee = pot × fee rate. Net payout = pot − fee.
- Charged late days = days after the due date − grace days.
- Penalty = min(contribution × daily rate × late days, contribution × cap). Penalties go to the group fund.
- Balance = received − paid in − penalties. Trust score = on-time payments ÷ paid payments.

## Safety rules built into the code

- The server calculates the amount and the penalty; the client only displays them.
- A payment, its ledger entries and the fund update are written in one database transaction.
- `ledger_entries` cannot be updated or deleted (database trigger). A correction is a new entry.
- One payment per member per cycle (unique key); a repeated request or webhook creates no second payment.
- Only active members read a group's data; only the admin approves members, confirms cash and payouts.
- Passwords are hashed with bcrypt, logins are rate limited, important actions go to `audit_log`.

## Connecting YooMoney later

All payment logic uses the provider interface in `backend/src/providers`. Write `createPayment` and `parseWebhook`
in `yoomoney.js` according to the gateway documentation, set `PAYMENT_PROVIDER=yoomoney`, and the rest of the app
stays the same. Check the gateway's rules on who may hold the money before going public.

## Tests and CI

```bash
cd backend && npm test      # calculation functions
cd frontend && npm test     # client calculation and formatting helpers
```

`.github/workflows/ci.yml` runs the tests and the frontend build on every push to `main`.
Deploy: connect the repository to Vercel (frontend, set the `/api` rewrite to the backend URL) and Render (backend + PostgreSQL).

## Status and next steps

Done: accounts, groups, invitations, approvals, schedule, payments with penalties, ledger, group account,
calculator, RU/EN, Docker, CI.

Not done yet: two-step payout approval (columns exist in `cycles`), notifications and the Telegram bot,
trust-score and analytics charts, proof-of-payment upload, disputes, dark mode, real payment provider,
ESLint, backend integration tests, performance metrics table and the usability test for the report.
