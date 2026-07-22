# Indian Mutual Fund vs Nifty 50 Performance Analyzer
## Product & Technical Documentation

**Version:** 1.0
**Document Type:** Product Requirements & Technical Specification
**Last Updated:** July 2026

---

## 1. Overview

### 1.1 Purpose
The **Mutual Fund vs Nifty 50 Analyzer** is a web/mobile application that helps Indian retail investors evaluate how their mutual funds have performed relative to the broad market (Nifty 50 index) over the trailing 6-month period. The app visualizes performance side-by-side and automatically surfaces funds that have corrected (fallen), risen sharply, or simply tracked the market.

### 1.2 Problem Statement
Retail investors often struggle to answer a simple question: *"Is my fund actually beating the market, or would I have been better off in an index fund?"* Fund fact sheets rarely present this comparison clearly, and identifying outlier funds (big gainers, big losers, close trackers) across thousands of schemes is manual and time-consuming.

### 1.3 Target Users
- Retail mutual fund investors
- Financial advisors / RIAs (Registered Investment Advisors)
- Personal finance content creators and researchers

### 1.4 Core Value Proposition
- One-click comparison of any mutual fund (or the whole fund universe) against Nifty 50
- Automated ranking: biggest correction, biggest rise, closest market followers
- Clear, exportable visualizations

---

## 2. Scope

### 2.1 In Scope
- Equity and hybrid mutual funds registered with AMFI (Association of Mutual Funds in India)
- 6-month (rolling, configurable) performance window
- Benchmark: Nifty 50 (NSE)
- NAV-based return calculation
- Graphical comparison (line chart, normalized to base 100)
- Three ranked leaderboards: Top 10 Corrected, Top 10 Risen, Top 10 Following the Market

### 2.2 Out of Scope (v1)
- Debt funds, liquid funds, international funds
- Intraday/real-time NAV (NAV is published once daily by AMCs)
- Portfolio-level (multi-fund holding) analysis
- Tax / capital gains computation
- Direct vs Regular plan splitting (v1 assumes Direct plan, Growth option)

---

## 3. Key Features

### 3.1 Fund vs Nifty 50 Comparison Graph
- Interactive line chart plotting **Fund NAV growth** vs **Nifty 50 index growth**, both normalized to a base value of 100 at the start of the 6-month window, so relative performance is visually comparable regardless of absolute price levels.
- X-axis: Date (daily, last 6 months)
- Y-axis: Normalized value (Base = 100)
- Two lines: Fund (selected scheme) and Nifty 50 (benchmark)
- Tooltip on hover: exact date, fund NAV, Nifty level, % change for both
- Toggle to switch between "Absolute Growth" and "% Return" view
- Ability to search/select any fund from a searchable dropdown (by AMC name, scheme name, or scheme code)
- Shaded region highlighting periods of outperformance (fund above Nifty) vs underperformance (fund below Nifty)

### 3.2 Top 10 Corrected Mutual Funds
- Ranks the 10 mutual funds with the **largest negative 6-month return** (biggest fall in NAV)
- Displayed as a table with: Rank, Fund Name, AMC, Category, 6M Return (%), Current NAV, Nifty 50 6M Return (for reference)
- Optional filter by fund category (Large Cap, Mid Cap, Small Cap, Flexi Cap, Sectoral, etc.)

### 3.3 Top 10 Risen Mutual Funds
- Ranks the 10 mutual funds with the **largest positive 6-month return**
- Same table structure as above
- Highlights whether the rise outpaced Nifty 50's own return in the same period

### 3.4 Top 10 Market-Following Mutual Funds
- Identifies the 10 funds whose performance pattern most closely **tracks** Nifty 50 over the 6-month period
- "Following the market" is measured using a similarity/tracking score (see Section 5.3), not just similar returns — a fund with the same *end return* but a very different *path* is not considered a close follower
- Useful for investors checking "closet indexers" — actively managed funds that behave like index funds despite charging active fees

---

## 4. Data Requirements & Sources

| Data | Source | Frequency |
|---|---|---|
| Mutual Fund NAV history | AMFI NAV India (amfiindia.com) daily NAV files | Daily |
| Scheme master (name, category, AMC, scheme code) | AMFI scheme master list | Daily/on change |
| Nifty 50 index closing values | NSE India historical index data | Daily |
| Fund category classification | AMFI / SEBI categorization | Static, refreshed quarterly |

**Notes:**
- AMFI publishes daily NAV as flat files; the app should ingest and store these historically rather than re-fetching each time.
- Nifty 50 is used as the sole benchmark in v1 since it represents the broad large-cap Indian market; category-specific benchmarking (e.g., Nifty Midcap 150 for mid-cap funds) is a planned future enhancement (see Section 9).
- Only NAVs for **Growth option, Direct plan** are used to avoid distortion from dividend payouts and distributor commissions.

---

## 5. Methodology & Calculations

### 5.1 6-Month Return Calculation
For each fund and for Nifty 50:

```
6M Return (%) = ((NAV_end - NAV_start) / NAV_start) * 100
```

- `NAV_start` = NAV on the first available trading day exactly 6 months prior to the analysis date
- `NAV_end` = NAV on the most recent available trading day
- If a fund was launched less than 6 months ago, it is excluded from ranking tables (insufficient history) but may still appear in search/comparison

### 5.2 Normalized Growth Series (for the graph)
```
Normalized_Value(t) = (NAV(t) / NAV_start) * 100
```
Applied identically to both the fund and Nifty 50 so both series start at 100 on day 1, making relative movement directly readable.

### 5.3 "Following the Market" Score (Tracking Similarity)
A fund is considered to be "following the market" if its NAV movement pattern closely mirrors Nifty 50's movement, not just its final return. This is computed using a composite score of:

1. **Correlation coefficient (r)** between the fund's daily returns and Nifty 50's daily returns over the 6-month window (measures whether they move together day-to-day)
2. **Tracking error** — the standard deviation of the difference between the fund's daily returns and Nifty 50's daily returns (lower = closer tracking)
3. **Beta (β)** relative to Nifty 50, calculated via regression of fund daily returns against Nifty 50 daily returns (values close to 1 indicate market-like sensitivity)

```
Tracking Score = w1*(Correlation) - w2*(Tracking Error) - w3*|Beta - 1|
```
(Default weights: w1 = 0.5, w2 = 0.3, w3 = 0.2 — configurable)

The 10 funds with the **highest Tracking Score** are shown in the "Following the Market" table.

### 5.4 Categorization Logic Summary

| Table | Ranking Metric | Sort Order |
|---|---|---|
| Top 10 Corrected | 6M Return (%) | Ascending (most negative first) |
| Top 10 Risen | 6M Return (%) | Descending (most positive first) |
| Top 10 Following Market | Tracking Score | Descending (highest similarity first) |

---

## 6. User Interface / Screens

### 6.1 Home / Dashboard
- Summary card: Nifty 50 6-month return
- Quick links to the three leaderboard tables
- Search bar to jump directly to a specific fund's comparison view

### 6.2 Fund Comparison View
- Fund selector (searchable dropdown)
- Comparison line chart (Section 3.1)
- Key stats panel: Fund 6M return, Nifty 50 6M return, Alpha (fund return − Nifty return), Beta, Correlation
- Export chart as PNG / data as CSV

### 6.3 Leaderboard Views (3 tabs)
- Tab 1: Top 10 Corrected
- Tab 2: Top 10 Risen
- Tab 3: Top 10 Following Market
- Each tab: sortable table, category filter, click-through to that fund's Comparison View
- "As of [date]" timestamp shown clearly since NAV updates daily

### 6.4 Filters (global, where applicable)
- Fund category (Large Cap / Mid Cap / Small Cap / Flexi Cap / ELSS / Sectoral-Thematic / Hybrid)
- AMC (fund house)
- Minimum AUM (to exclude very small/illiquid schemes, optional)

---

## 7. High-Level Architecture

```
                          ┌─────────────────────────┐
                          │   AMFI NAV Data Feed     │
                          │   NSE Nifty 50 Data Feed │
                          └────────────┬─────────────┘
                                       │  (daily batch ingestion)
                                       ▼
                          ┌─────────────────────────┐
                          │   Data Ingestion Layer   │
                          │  (fetch, parse, validate)│
                          └────────────┬─────────────┘
                                       ▼
                          ┌─────────────────────────┐
                          │   Time-Series Database   │
                          │ (fund NAV + index history)│
                          └────────────┬─────────────┘
                                       ▼
                          ┌─────────────────────────┐
                          │  Analytics & Ranking     │
                          │  Engine (returns, beta,  │
                          │  correlation, tracking)  │
                          └────────────┬─────────────┘
                                       ▼
                          ┌─────────────────────────┐
                          │       API Layer          │
                          └────────────┬─────────────┘
                                       ▼
                          ┌─────────────────────────┐
                          │   Web / Mobile Frontend  │
                          │ (charts + leaderboards)  │
                          └─────────────────────────┘
```

### 7.1 Component Responsibilities
- **Data Ingestion Layer**: Downloads daily AMFI NAV files and NSE index data, parses and validates them, handles missing/holiday dates
- **Time-Series Database**: Stores historical NAV per scheme code and historical Nifty 50 closing values
- **Analytics & Ranking Engine**: Runs nightly batch jobs to compute 6M returns, correlation, beta, tracking error for every fund; persists ranked leaderboards
- **API Layer**: Serves comparison data, leaderboard data, and fund search to the frontend
- **Frontend**: Renders charts and tables, handles user interaction and filtering

---

## 8. Suggested Tech Stack (Reference)

| Layer | Suggested Options |
|---|---|
| Data ingestion | Python (pandas, requests/httpx) scheduled via cron or Airflow |
| Database | PostgreSQL / TimescaleDB (time-series optimized) |
| Analytics engine | Python (pandas, numpy, scipy for correlation/regression) |
| API | FastAPI / Node.js (Express) REST or GraphQL |
| Frontend | React with a charting library (e.g., Recharts, Chart.js, or D3) |
| Hosting | Any cloud provider (AWS/GCP/Azure) with daily batch job scheduling |

*(This is a reference stack; actual implementation choice is flexible.)*

---

## 9. API Design (Reference Endpoints)

| Endpoint | Method | Description |
|---|---|---|
| `/api/funds/search?q=` | GET | Search funds by name/AMC/scheme code |
| `/api/funds/{scheme_code}/comparison?period=6m` | GET | Returns normalized NAV series + Nifty 50 series for charting |
| `/api/funds/{scheme_code}/stats?period=6m` | GET | Returns 6M return, alpha, beta, correlation, tracking score |
| `/api/leaderboard/corrected?period=6m&category=` | GET | Top 10 corrected funds |
| `/api/leaderboard/risen?period=6m&category=` | GET | Top 10 risen funds |
| `/api/leaderboard/following-market?period=6m&category=` | GET | Top 10 market-following funds |
| `/api/benchmark/nifty50?period=6m` | GET | Raw Nifty 50 historical series |

---

## 10. Data Model (Simplified Schema)

**scheme_master**
| Column | Type | Description |
|---|---|---|
| scheme_code | INT (PK) | AMFI unique scheme code |
| scheme_name | TEXT | Full scheme name |
| amc_name | TEXT | Fund house |
| category | TEXT | Large Cap / Mid Cap / etc. |
| plan_type | TEXT | Direct / Regular |
| option_type | TEXT | Growth / IDCW |
| launch_date | DATE | Scheme inception date |

**nav_history**
| Column | Type | Description |
|---|---|---|
| scheme_code | INT (FK) | References scheme_master |
| nav_date | DATE | NAV date |
| nav_value | DECIMAL | NAV on that date |

**nifty_history**
| Column | Type | Description |
|---|---|---|
| trade_date | DATE | Trading date |
| closing_value | DECIMAL | Nifty 50 closing value |

**fund_analytics_snapshot** (refreshed nightly)
| Column | Type | Description |
|---|---|---|
| scheme_code | INT (FK) | References scheme_master |
| period | TEXT | e.g., "6M" |
| return_pct | DECIMAL | 6-month return |
| alpha | DECIMAL | Fund return − Nifty return |
| beta | DECIMAL | Regression beta vs Nifty |
| correlation | DECIMAL | Correlation vs Nifty daily returns |
| tracking_error | DECIMAL | Std dev of return differences |
| tracking_score | DECIMAL | Composite following-the-market score |
| computed_at | TIMESTAMP | Snapshot generation time |

---

## 11. Assumptions & Limitations

- NAV data is published once per business day by AMCs; the app is not intended for intraday trading decisions.
- Only Direct Plan, Growth Option NAVs are analyzed in v1 to keep comparisons consistent.
- Nifty 50 is used as a single universal benchmark; this may not be the most appropriate benchmark for sector, mid-cap, or small-cap funds (flagged as a future enhancement).
- Past 6-month performance is descriptive only and is **not investment advice or a predictor of future returns**.
- Funds younger than 6 months are excluded from ranking tables due to insufficient history.
- The app relies on third-party data (AMFI, NSE) and does not guarantee real-time accuracy — data should be considered "as published" by the source, typically with a one business-day lag.

---

## 12. Disclaimer (to be shown in-app)

> This application is for informational and educational purposes only. It does not constitute investment advice, a recommendation, or an offer to buy or sell any mutual fund scheme. Mutual fund investments are subject to market risks. Past performance is not indicative of future results. Users should read scheme-related documents carefully and/or consult a SEBI-registered investment advisor before making investment decisions.

---

## 13. Future Enhancements (Post v1)

- Category-specific benchmarks (Nifty Midcap 150, Nifty Smallcap 250, sector indices)
- Support for Regular plans and IDCW option
- Custom date range selection (not just fixed 6-month window)
- Portfolio-level analysis (multiple funds combined, weighted by holding)
- SIP (Systematic Investment Plan) return comparison, not just lumpsum NAV comparison
- Alerts/notifications when a held fund's tracking score or return crosses a threshold
- Expense ratio and AUM overlay on comparison view
- Debt and international fund support

---

## 14. Glossary

| Term | Meaning |
|---|---|
| **NAV** | Net Asset Value — the per-unit price of a mutual fund |
| **AMC** | Asset Management Company — the fund house managing the scheme |
| **AMFI** | Association of Mutual Funds in India — industry body publishing daily NAV data |
| **Nifty 50** | NSE's benchmark index of the top 50 Indian companies by market cap |
| **Alpha** | Excess return of a fund over its benchmark |
| **Beta** | A measure of a fund's sensitivity to market movements |
| **Tracking Error** | How much a fund's returns deviate from its benchmark's returns |
| **Correction** | A notable decline in NAV/price over the period under review |

---

*End of Document*
