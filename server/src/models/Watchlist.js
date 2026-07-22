const mongoose = require('mongoose');

const watchlistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', index: true },
    schemeCode: { type: Number, required: true },
    schemeName: { type: String, required: true }, // snapshotted at add-time, same pattern as PortfolioHolding
  },
  { timestamps: true, collection: 'watchlist' }
);

watchlistSchema.index({ userId: 1, schemeCode: 1 }, { unique: true });

module.exports = mongoose.model('Watchlist', watchlistSchema);
