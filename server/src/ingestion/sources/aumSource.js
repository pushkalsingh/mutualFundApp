const httpGetText = require('../../utils/httpGetText');
const logger = require('../../utils/logger');

// AMFI itself only publishes Average AUM (AAUM) as a quarterly, AMC-level
// PDF/Excel disclosure with no scheme-level breakdown and no stable API.
// This community-maintained mirror re-publishes AMFI's scheme-level AAUM
// figures (refreshed daily) as a plain CSV, keyed by the same AMFI scheme
// code used everywhere else in this app (mfapi.in, our SchemeMaster docs),
// so no reconciliation/matching logic is needed — just a join on
// schemeCode. See https://github.com/InertExpert2911/Mutual_Fund_Data.
const AUM_CSV_URL = 'https://raw.githubusercontent.com/InertExpert2911/Mutual_Fund_Data/main/mutual_fund_data.csv';

// Handles the CSV's one quoted-field edge case (a scheme name containing a
// literal comma, wrapped in double quotes) without pulling in a CSV library
// for what's otherwise a trivial flat file.
function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

let cachedMap = null;

// Returns Map<schemeCode(number), aumCr(number)>. Cached per process — AAUM
// is a quarterly figure, refetching it on every request would be wasted
// work.
async function fetchAumByScheme() {
  if (cachedMap) return cachedMap;
  const csv = await httpGetText(AUM_CSV_URL);
  const lines = csv.split('\n');
  const header = parseCsvLine(lines[0]);
  const codeIdx = header.indexOf('Scheme_Code');
  const aumIdx = header.indexOf('Average_AUM_Cr');
  if (codeIdx === -1 || aumIdx === -1) {
    throw new Error('aumSource: unexpected CSV header shape, missing Scheme_Code/Average_AUM_Cr');
  }
  const map = new Map();
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) continue;
    const fields = parseCsvLine(line);
    const schemeCode = Number(fields[codeIdx]);
    const aumCr = Number(fields[aumIdx]);
    if (Number.isFinite(schemeCode) && Number.isFinite(aumCr)) {
      map.set(schemeCode, aumCr);
    }
  }
  logger.info(`aumSource: loaded AUM figures for ${map.size} schemes`);
  cachedMap = map;
  return map;
}

module.exports = { fetchAumByScheme };
