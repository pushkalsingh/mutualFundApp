const { BROKERS } = require('../config/brokers');

// Affiliate/referral partner CTA config, read from environment rather than
// the database — this is app-wide static config, not user data. Each
// broker is only included if its own PARTNER_URL_<KEY> is actually set, so
// the app never ships a dead/placeholder link to a real visitor by
// accident — same principle as the original single-partner design, now
// applied per broker.
function getPartnerConfig() {
  const ctaLabel = process.env.PARTNER_CTA_LABEL || 'Open a Demat Account';
  const disclosure = process.env.PARTNER_DISCLOSURE || 'Sponsored — we may earn a commission if you sign up through this link.';

  const brokers = BROKERS.map((broker) => ({
    key: broker.key,
    name: broker.name,
    url: process.env[`PARTNER_URL_${broker.key}`] || '',
    ctaLabel,
  })).filter((broker) => Boolean(broker.url));

  return {
    enabled: brokers.length > 0,
    disclosure,
    brokers,
  };
}

module.exports = { getPartnerConfig };
