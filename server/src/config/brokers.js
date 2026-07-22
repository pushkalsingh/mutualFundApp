// Curated list of well-known, currently-operating Indian stockbrokers
// (discount + full-service) — used to render a multi-broker "Open a Demat
// Account" CTA instead of a single generic partner link. Each broker's
// affiliate/referral URL comes from its own env var (PARTNER_URL_<key>,
// see server/.env.example) — a broker with no URL configured is simply
// omitted from the rendered list (same "leave it empty to hide" pattern
// the original single-partner PARTNER_URL used), so nothing fake or
// unconfigured ever ships to a real visitor.
const BROKERS = [
  { key: 'ZERODHA', name: 'Zerodha' },
  { key: 'GROWW', name: 'Groww' },
  { key: 'UPSTOX', name: 'Upstox' },
  { key: 'ANGELONE', name: 'Angel One' },
  { key: 'ICICIDIRECT', name: 'ICICI Direct' },
  { key: 'HDFCSEC', name: 'HDFC Securities' },
  { key: 'KOTAKSEC', name: 'Kotak Securities' },
  { key: 'MOTILALOSWAL', name: 'Motilal Oswal' },
  { key: 'SHAREKHAN', name: 'Sharekhan' },
  { key: 'IIFL', name: 'IIFL Securities' },
  { key: 'AXISDIRECT', name: 'Axis Direct' },
  { key: 'SBISECURITIES', name: 'SBI Securities' },
  { key: 'PAYTMMONEY', name: 'Paytm Money' },
  { key: 'FIVEPAISA', name: '5paisa' },
  { key: 'NUVAMA', name: 'Nuvama (Edelweiss)' },
  { key: 'RELIGARE', name: 'Religare Broking' },
  { key: 'GEOJIT', name: 'Geojit' },
  { key: 'YESSECURITIES', name: 'Yes Securities' },
  { key: 'JMFINANCIAL', name: 'JM Financial' },
  { key: 'IDBICAPITAL', name: 'IDBI Capital' },
];

module.exports = { BROKERS };
