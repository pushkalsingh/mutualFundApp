const mongoose = require('mongoose');

// Single-document collection recording which ingestion source last
// populated the database, so the frontend can show an accurate disclaimer
// (synthetic sample data vs real AMFI/NSE-derived data) instead of a
// static claim that goes stale once a different seed script runs.
const ingestionMetaSchema = new mongoose.Schema(
  {
    source: { type: String, required: true, enum: ['sample', 'real'] },
    seededAt: { type: Date, required: true },
  },
  { collection: 'ingestion_meta' }
);

module.exports = mongoose.model('IngestionMeta', ingestionMetaSchema);
