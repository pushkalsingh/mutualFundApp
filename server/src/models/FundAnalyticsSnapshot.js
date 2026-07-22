const mongoose = require('mongoose');

const fundAnalyticsSnapshotSchema = new mongoose.Schema(
  {
    schemeCode: { type: Number, required: true },
    period: { type: String, required: true }, // e.g. "6M"
    returnPct: { type: Number, required: true },
    alpha: { type: Number, required: true },
    beta: { type: Number, required: true },
    correlation: { type: Number, required: true },
    trackingError: { type: Number, required: true },
    trackingScore: { type: Number, required: true },
    // Extension beyond the doc's literal schema: this is navEnd, already
    // computed during the batch run. Persisting it avoids an extra
    // per-fund query when rendering the "Current NAV" leaderboard column.
    currentNav: { type: Number, required: true },
    // Module A/B additions (risk-adjusted return + drawdown analytics).
    // Nullable: e.g. sortinoRatio is null when a fund has zero down-days
    // in the window, recoveryDays is null when it hasn't yet recovered.
    sharpeRatio: { type: Number, default: null },
    sortinoRatio: { type: Number, default: null },
    maxDrawdownPct: { type: Number, default: null },
    recoveryDays: { type: Number, default: null },
    upsideCapturePct: { type: Number, default: null },
    downsideCapturePct: { type: Number, default: null },
    computedAt: { type: Date, default: Date.now },
  },
  { collection: 'fund_analytics_snapshot' }
);

// Upsert target: re-running the batch overwrites the row for that period
// rather than accumulating history.
fundAnalyticsSnapshotSchema.index({ schemeCode: 1, period: 1 }, { unique: true });
// Support leaderboard sort/filter queries using an index instead of an
// in-memory sort.
fundAnalyticsSnapshotSchema.index({ period: 1, returnPct: 1 });
fundAnalyticsSnapshotSchema.index({ period: 1, trackingScore: -1 });

module.exports = mongoose.model('FundAnalyticsSnapshot', fundAnalyticsSnapshotSchema);
