const mongoose = require('mongoose');
const { CATEGORIES } = require('../config/constants');

const schemeMasterSchema = new mongoose.Schema(
  {
    schemeCode: { type: Number, required: true, unique: true },
    schemeName: { type: String, required: true },
    amcName: { type: String, required: true },
    category: { type: String, required: true, enum: CATEGORIES },
    planType: { type: String, required: true, enum: ['Direct', 'Regular'], default: 'Direct' },
    optionType: { type: String, required: true, enum: ['Growth', 'IDCW'], default: 'Growth' },
    launchDate: { type: Date, required: true },
    // Extension beyond the doc's literal schema: backs the optional
    // "minimum AUM" global filter (Section 6.4). Nullable/optional.
    aumCr: { type: Number },
    // Extension beyond the doc's literal schema: AMFI's scheme type
    // (e.g. "Open Ended Schemes"), surfaced alongside category so a fund
    // shows its structural type as well as its investment style.
    schemeType: { type: String },
  },
  { timestamps: true, collection: 'scheme_master' }
);

schemeMasterSchema.index({ category: 1 });
schemeMasterSchema.index({ amcName: 1 });

module.exports = mongoose.model('SchemeMaster', schemeMasterSchema);
