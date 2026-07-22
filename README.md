# Mutual Fund vs Nifty 50 Analyzer

Compares Indian mutual fund NAV performance against the Nifty 50 index
(and, for Mid/Small Cap funds, a category-appropriate benchmark) across
selectable time windows (1M/3M/6M/1Y), plus a full risk-analytics engine
(Sharpe/Sortino, drawdown, rolling returns, SIP/XIRR, portfolio overlap,
sector/cap allocation) and multi-user portfolio/watchlist/alert tracking.
See [`Mutual-Fund-vs-Nifty50-Analyzer-Documentation.md`](./Mutual-Fund-vs-Nifty50-Analyzer-Documentation.md)
for the original product spec and
[`Product Requirements Document - Mutual Fund Analytics Engine Feature Expansion.docx`](<./Product Requirements Document - Mutual Fund Analytics Engine Feature Expansion.docx>)
for the analytics-engine expansion this build implements.

## Stack

- **server/** — Node.js + Express + Mongoose (MongoDB)
- **client/** — Angular 22 (standalone components) + Chart.js/ng2-charts

## Data sources

The ingestion layer is a swappable abstraction
(`server/src/ingestion/ingestionSource.interface.js`) with two
implementations:

- **`sampleDataSource.js`** (default, `npm run seed`) — real Indian AMC/scheme
  names (HDFC, ICICI Prudential, SBI, Axis, Kotak, Nippon India, UTI, Parag
  Parikh, Mirae Asset, DSP, HSBC) paired with synthetically generated NAV
  history (a single-factor random walk against a synthetic Nifty series).
  No internet access needed; fast and deterministic-ish for demos.
- **`amfiSource.js` + `nseSource.js`** (`npm run seed:real`) — real data.
  Mutual fund identities and NAV history come from
  [mfapi.in](https://www.mfapi.in) (a free API mirroring AMFI's own daily
  NAV data — AMFI's own site only publishes a same-day flat file with no
  history endpoint), pulled back **15 years** to give the Rolling Returns
  module a real distribution to work with. Nifty 50 history comes from
  Yahoo Finance's unofficial chart API for `^NSEI` (NSE has no simple
  public historical-index API). Both are free and keyless, but unofficial
  third-party dependencies that could change format without notice.
  `amfiSource.js` resolves a curated list of ~76 real Direct-Growth scheme
  codes across 12 categories (see the comments in that file for how to
  refresh a code if AMFI renames a scheme).
- **AUM** (`ingestion/sources/aumSource.js`) — AMFI itself only publishes
  Average AUM as a quarterly, AMC-level PDF/Excel with no scheme-level API,
  so this pulls a community-maintained daily CSV mirror
  ([`InertExpert2911/Mutual_Fund_Data`](https://github.com/InertExpert2911/Mutual_Fund_Data))
  keyed by the same AMFI scheme code, and also appends one data point per
  scheme per day to `aum_history` so the AUM Trend module has a real
  (if initially thin) time series to work with.
- **Category benchmarks** (`ingestion/ingestCategoryBenchmarks.js`) — Mid
  Cap and Small Cap schemes get an *additional* alpha figure against Nifty
  Midcap 150 / Smallcap 250 (Yahoo Finance tickers `NIFTYMIDCAP150.NS` /
  `NIFTYSMLCAP250.NS`), alongside their existing Nifty 50 comparison — this
  is additive, not a replacement, so every other category is unaffected.

Whichever source you last seeded with is recorded in the `ingestion_meta`
collection and surfaced via `GET /api/meta` — the app's footer disclaimer
reads it and shows an accurate "demo/simulated" vs "live data" banner
automatically.

### Daily auto-refresh

The Express server (`npm run dev` / `npm start`) schedules an in-process
daily job (`server/src/jobs/scheduler.js`, via `node-cron`) that re-runs the
real AMFI/NSE ingestion + analytics automatically — by default at 9 PM IST,
after AMFI typically publishes the day's NAVs. On startup it also checks
whether the data is missing or more than 24h stale and, if so, refreshes
immediately instead of waiting for the next scheduled run. It only touches
the database while you're on the **real** data pipeline — if you've
deliberately re-seeded with `npm run seed` (synthetic sample data), the
scheduler leaves it alone rather than silently overwriting it.

Configure via `server/.env`:

```
ENABLE_DAILY_REFRESH=false         # default: manual-only (see below)
REFRESH_CRON_SCHEDULE=0 21 * * *   # cron expression, only used if enabled
REFRESH_CRON_TIMEZONE=Asia/Kolkata
```

**Defaults to manual-only** (`ENABLE_DAILY_REFRESH=false`): the header's
"Update to Latest Data" button (`POST /api/meta/refresh`) always works
regardless of this setting, since it calls the refresh directly rather
than through the scheduler — this flag only controls the automatic cron
schedule and the startup staleness check. Set it to `true` to also refresh
automatically.

## Analytics engine

Beyond the base 6-month point-to-point comparison, the Compare page (and
underlying API) exposes:

- **Selectable periods** — 1M/3M/6M/1Y, driven by a single table
  (`config/constants.js` → `PERIOD_DEFINITIONS`) so adding a new one is
  additive, not a redesign.
- **Risk-adjusted metrics** — Sharpe ratio, Sortino ratio (assumed risk-free
  rate is a fixed, env-overridable constant — there's no free live feed for
  it), Max Drawdown, Recovery Time (trading days back to the pre-drawdown
  peak), and Upside/Downside Capture vs. Nifty 50.
- **Rolling Returns** (1Y/3Y/5Y) — sweeps every possible holding-period
  window across a fund's full NAV history and reports the return
  *distribution* (avg/median/min/max/stddev, % positive, % beating
  benchmark), not just a single point-to-point number.
- **SIP & XIRR Simulator** — simulates a recurring monthly investment using
  a fund's actual historical NAV on each installment date, then solves for
  the annualized XIRR (Newton's method, `analytics/xirr.js`) across the
  whole cash-flow stream.
- **Portfolio Overlap Matrix** — pairwise "sum of the smaller weight per
  shared stock" overlap % across up to 10 selected funds, reusing the
  Groww holdings scrape (see below).
- **Sector & Market Cap Allocation** — aggregates a fund's disclosed top
  holdings by sector and cap bucket, plus an approximate (best-effort,
  differing-taxonomy) comparison against Nifty 50's own sector weights.
- **Cost & Turnover calculators** (`/calculators`) — Direct-vs-Regular TER
  wealth-erosion and portfolio-turnover-ratio impact. These are explicitly
  illustrative "plug in your own numbers" tools, not per-fund data — TER
  and turnover ratio aren't published in any free/structured feed (they
  live in per-AMC factsheet PDFs), so real fund-specific figures aren't
  fabricated here.

## Test Portfolio (scenario simulator)

`/test-portfolio` (under the "My Portfolio" nav dropdown) lets a user build
a hypothetical portfolio (fund + amount, no purchase date/lock-in) and run
it through three scenarios: **Rise**, **Flat**, and **Correction**. These
are percentile cutoffs (75th/50th/10th) from the real historical
distribution of rolling 3-year annualized Nifty 50 returns over the
trailing 10 years (`analytics/scenarioEngine.js`) — not a forecast. Each
fund is then projected under each scenario using its own real historical
1Y alpha/beta (CAPM-style: `expected return = alpha + beta × scenario
return`), compounded out to 6-month/1-year/3-year horizons. Full CRUD
(create/list/edit/delete) plus Predict, all per-user.

## Affiliate/referral CTA (monetization)

A "Sponsored" call-to-action (`AffiliateCtaComponent`) appears on the
Dashboard, Leaderboards, Sectors, and Compare pages, listing up to 20
well-known Indian brokers (`server/src/config/brokers.js`) as individual
"Open a Demat Account" buttons — each shown only if its own
`PARTNER_URL_<KEY>` is set in `server/.env`:

```
PARTNER_CTA_LABEL=Open a Demat Account
PARTNER_DISCLOSURE=Sponsored — we may earn a commission if you sign up through this link.
PARTNER_URL_ZERODHA=https://broker.example.com/your-real-tracked-referral-link
PARTNER_URL_GROWW=
PARTNER_URL_UPSTOX=
... (see .env.example for the full list of 20 broker keys)
```

Leave a broker's URL empty to omit it; leave all of them empty to hide the
CTA entirely. The values currently in `server/.env` are `example.com`
placeholders for local testing only — replace them with real broker
partner-program links before deploying. See `server/src/services/partnerService.js`
for details, and the "monetization" discussion in this repo's chat history
for the realistic path to getting a real referral link (peer refer-and-earn
vs. a formal CPA affiliate/partner dashboard) and the regulatory line
(informational tool vs. SEBI-registered investment advice).

## User accounts & portfolio tracking

Real multi-user accounts (`server/src/models/User.js`, bcrypt-hashed
passwords, JWT in an httpOnly cookie — see `authService.js`) back a
personal portfolio feature. A logged-in user can add a fund either as a
**lumpsum** (amount + purchase date, `POST /api/portfolio`) or as a **SIP**
(`POST /api/portfolio/sip` — monthly amount + start date + day-of-month),
which creates one lot per month, each priced at that fund's actual
historical NAV, exactly like the standalone SIP simulator. Every lot is
its own document (`PortfolioHolding`), so multiple lots/lump sums for the
same fund coexist naturally.

Gain/loss has **no separate refresh step** — `GET /api/portfolio`
always looks up each holding's *latest* `nav_history` entry live, so
reloading the Portfolio page after any data refresh (the header button,
the daily schedule, or startup catch-up) shows current numbers
automatically. The page also shows:

- **Portfolio XIRR** (`GET /api/portfolio/xirr`) — every lot's purchase is
  a real-dated cash outflow; current value is the terminal inflow.
- **Portfolio vs. Nifty 50** (`GET /api/portfolio/history`) — a genuine
  apples-to-apples comparison: simulates the *same cash amounts on the
  same dates* going into Nifty 50 instead, rather than naively rebasing
  both series to 100 (which would be misleading for money added over
  time, not all at once).
- **Category allocation** (`GET /api/portfolio/allocation`) — current
  value grouped by each holding's fund category.

**Watchlist** (`/watchlist`, `server/src/models/Watchlist.js`) lets a user
track funds without adding them as real holdings — each entry is enriched
with its current 6M return/alpha/AUM at read time.

**Alert thresholds** (`/alerts`, `server/src/models/AlertThreshold.js`) —
set a return% or NAV threshold (above/below) on any fund; checked once per
daily refresh (`services/alertService.js`, wired into
`jobs/dailyRefreshJob.js`) with a 24h re-trigger cooldown, emailing the
user when crossed.

### Email (verification, password reset, alerts)

`server/src/utils/mailer.js` is dev-safe by default: with no `SMTP_HOST`
configured, it creates a throwaway [Ethereal](https://ethereal.email/)
test inbox (a nodemailer testing service — no real email is ever sent)
and logs a clickable preview URL for every email, so verification/reset
links and alert notifications are fully testable locally without any real
mailbox. Set `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`MAIL_FROM` in
`.env` to go live with a real mailbox.

New accounts get a verification email automatically (dismissible banner
shown until verified, with a resend button); `POST /api/auth/forgot-password`
+ `/reset-password` handle password resets. Both verification and reset
tokens are random (not JWTs) and only their SHA-256 hash is persisted, so a
DB leak alone doesn't hand out a usable link.

`JWT_SECRET` in `server/.env` is a randomly-generated local-dev value —
generate a fresh one for any real deployment and never reuse it:
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Sign in with Google

Alongside email/password (any domain — Gmail or otherwise — works
identically for signup/login/reset), users can authenticate via "Sign in
with Google" (Google Identity Services' ID-token flow — no server-side
OAuth redirect, no client secret needed; the token is verified
server-side with `google-auth-library` before any session is created).
Signing in with Google auto-links to an existing password account with
the same email (so the same person doesn't end up with two separate
accounts) and marks the email verified automatically. The button is
hidden entirely — both server (`POST /api/auth/google`) and frontend
(`GoogleSignInButtonComponent`) — until `GOOGLE_CLIENT_ID` is set in
`server/.env`:

```
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

Create one at https://console.cloud.google.com/apis/credentials (OAuth
2.0 Client ID, type "Web application", add your frontend origin to
"Authorized JavaScript origins"). It's a public identifier, not a secret.

## Prerequisites

- Node.js 20+
- MongoDB running locally on `mongodb://localhost:27017` (Windows service
  or `mongod`)
- Internet access (only if using `npm run seed:real`)

## Setup

```bash
npm install                # root: installs `concurrently`
npm run install:all        # installs server/ and client/ dependencies
cp server/.env.example server/.env   # already present with sane local defaults
```

## Run

```bash
npm run seed        # OR npm run seed:real for live AMFI/NSE-derived data
npm run analyze      # runs the analytics batch job (returns, beta, correlation, tracking score)
npm run dev           # starts Express (:3000) and Angular (:4200, proxied) together
```

Open http://localhost:4200.

Re-run `seed`/`seed:real` + `analyze` any time to refresh the dataset (real
data changes daily; sample data is regenerated fresh each run) and see the
leaderboards/comparison charts update.

## API

See Section 9 of the doc, or `server/src/routes/`. Quick checks:

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/meta
curl "http://localhost:3000/api/leaderboard/corrected?period=6m&minAum=1000"
curl "http://localhost:3000/api/funds/search?q=Flexi"
curl "http://localhost:3000/api/funds/119160/rolling-returns?window=3y"
curl "http://localhost:3000/api/funds/119160/sip-simulator?amount=5000&startDate=2020-01-01"
curl "http://localhost:3000/api/funds/overlap?codes=119018,118632,118825"
```

## Testing

```bash
cd server && npm test   # Jest — analytics math, XIRR, periodService, category mapping
```
