const mongoose = require('mongoose');

const niftyHistorySchema = new mongoose.Schema(
  {
    tradeDate: { type: Date, required: true, unique: true },
    closingValue: { type: Number, required: true },
  },
  { collection: 'nifty_history' }
);

module.exports = mongoose.model('NiftyHistory', niftyHistorySchema);
