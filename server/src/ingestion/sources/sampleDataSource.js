const { subtractMonths, isWeekend } = require('../../utils/dateUtils');
const { INGESTION_WINDOW_MONTHS } = require('../../config/constants');

// Synthetic sample data source implementing the IngestionSource contract
// (see ../ingestionSource.interface.js). Used by `npm run seed` to make the
// app demoable end-to-end without live AMFI/NSE ingestion (future work).
//
// Fund NAV series are generated with a single-factor model against a
// synthetic Nifty 50 series (dailyReturn = alpha + beta*niftyDailyReturn +
// idiosyncraticNoise), not independent random walks. This makes the
// resulting correlation/beta/tracking-score analytics meaningful and
// differentiated across funds instead of arbitrary near-zero noise, and
// lets `alpha` drive believable "corrected" / "risen" / "market-following"
// leaderboard spreads.

// Generates a window wide enough to cover the longest supported period
// (1Y) plus a buffer, so a "first NAV on/after startDate" lookup always
// has data for every period (1M/3M/6M/1Y).
const GENERATION_WINDOW_MONTHS = INGESTION_WINDOW_MONTHS;

// AMC/scheme names below mirror the real curated fund list in
// ../amfiSource.js (same 76 real Indian funds), but all performance
// numbers (beta, alpha, volatility, launch date, AUM) are synthetic
// parameters for the random-walk generator below, NOT real historical
// data — see the disclaimer surfaced in the UI when this source is active.
const FUND_DEFINITIONS = [
  // Large Cap (8)
  { schemeCode: 500101, schemeName: 'HDFC Large Cap Fund', amcName: 'HDFC Asset Management Company', category: 'Large Cap', beta: 1.02, dailyAlpha: 0.0001, idioSigma: 0.0040, launchMonthsAgo: 60, basePrice: 145, aumCr: 8500 },
  { schemeCode: 500102, schemeName: 'ICICI Prudential Large Cap Fund (erstwhile Bluechip Fund)', amcName: 'ICICI Prudential Asset Management', category: 'Large Cap', beta: 0.97, dailyAlpha: -0.0002, idioSigma: 0.0035, launchMonthsAgo: 72, basePrice: 88, aumCr: 6200 },
  { schemeCode: 500103, schemeName: 'SBI Large Cap Fund', amcName: 'SBI Funds Management', category: 'Large Cap', beta: 1.00, dailyAlpha: 0.00002, idioSigma: 0.0025, launchMonthsAgo: 84, basePrice: 302, aumCr: 12000 },
  { schemeCode: 500104, schemeName: 'Nippon India Large Cap Fund', amcName: 'Nippon India Mutual Fund', category: 'Large Cap', beta: 1.04, dailyAlpha: 0.00012, idioSigma: 0.0038, launchMonthsAgo: 66, basePrice: 78, aumCr: 4400 },
  { schemeCode: 500105, schemeName: 'Mirae Asset Large Cap Fund', amcName: 'Mirae Asset Investment Managers', category: 'Large Cap', beta: 0.96, dailyAlpha: -0.00005, idioSigma: 0.0030, launchMonthsAgo: 90, basePrice: 112, aumCr: 9100 },
  { schemeCode: 500106, schemeName: 'Axis Large Cap Fund', amcName: 'Axis Asset Management Company', category: 'Large Cap', beta: 0.94, dailyAlpha: -0.00015, idioSigma: 0.0032, launchMonthsAgo: 78, basePrice: 55, aumCr: 3200 },
  { schemeCode: 500107, schemeName: 'UTI Large Cap Fund', amcName: 'UTI Asset Management', category: 'Large Cap', beta: 1.01, dailyAlpha: 0.00003, idioSigma: 0.0033, launchMonthsAgo: 96, basePrice: 168, aumCr: 3000 },
  { schemeCode: 500108, schemeName: 'Tata Large Cap Fund', amcName: 'Tata Asset Management', category: 'Large Cap', beta: 0.99, dailyAlpha: -0.00008, idioSigma: 0.0036, launchMonthsAgo: 84, basePrice: 341, aumCr: 2100 },

  // Mid Cap (8)
  { schemeCode: 500201, schemeName: 'Kotak Midcap Fund', amcName: 'Kotak Mahindra Asset Management', category: 'Mid Cap', beta: 1.15, dailyAlpha: 0.0003, idioSigma: 0.0090, launchMonthsAgo: 48, basePrice: 61, aumCr: 3400 },
  { schemeCode: 500202, schemeName: 'Axis Midcap Fund', amcName: 'Axis Asset Management Company', category: 'Mid Cap', beta: 1.20, dailyAlpha: -0.0001, idioSigma: 0.0100, launchMonthsAgo: 60, basePrice: 54, aumCr: 2100 },
  { schemeCode: 500203, schemeName: 'Nippon India Growth Mid Cap Fund', amcName: 'Nippon India Mutual Fund', category: 'Mid Cap', beta: 1.10, dailyAlpha: 0.0000, idioSigma: 0.0080, launchMonthsAgo: 36, basePrice: 39, aumCr: 1800 },
  { schemeCode: 500204, schemeName: 'DSP Midcap Fund', amcName: 'DSP Investment Managers', category: 'Mid Cap', beta: 1.08, dailyAlpha: 0.00015, idioSigma: 0.0085, launchMonthsAgo: 84, basePrice: 96, aumCr: 2800 },
  { schemeCode: 500205, schemeName: 'Motilal Oswal Midcap Fund', amcName: 'Motilal Oswal Asset Management', category: 'Mid Cap', beta: 1.22, dailyAlpha: 0.0005, idioSigma: 0.0105, launchMonthsAgo: 66, basePrice: 89, aumCr: 6500 },
  { schemeCode: 500206, schemeName: 'Edelweiss Mid Cap Fund', amcName: 'Edelweiss Asset Management', category: 'Mid Cap', beta: 1.12, dailyAlpha: -0.0002, idioSigma: 0.0095, launchMonthsAgo: 54, basePrice: 108, aumCr: 1000 },
  { schemeCode: 500207, schemeName: 'Invesco India Midcap Fund', amcName: 'Invesco Asset Management (India)', category: 'Mid Cap', beta: 1.14, dailyAlpha: 0.0001, idioSigma: 0.0088, launchMonthsAgo: 60, basePrice: 175, aumCr: 4600 },
  { schemeCode: 500208, schemeName: 'Tata Mid Cap Fund', amcName: 'Tata Asset Management', category: 'Mid Cap', beta: 1.09, dailyAlpha: -0.00025, idioSigma: 0.0092, launchMonthsAgo: 72, basePrice: 401, aumCr: 3800 },

  // Small Cap (8)
  { schemeCode: 500301, schemeName: 'SBI Small Cap Fund', amcName: 'SBI Funds Management', category: 'Small Cap', beta: 1.40, dailyAlpha: -0.0006, idioSigma: 0.0130, launchMonthsAgo: 48, basePrice: 27, aumCr: 950 },
  { schemeCode: 500302, schemeName: 'Nippon India Small Cap Fund', amcName: 'Nippon India Mutual Fund', category: 'Small Cap', beta: 1.35, dailyAlpha: 0.0005, idioSigma: 0.0120, launchMonthsAgo: 36, basePrice: 33, aumCr: 1100 },
  { schemeCode: 500303, schemeName: 'HDFC Small Cap Fund', amcName: 'HDFC Asset Management Company', category: 'Small Cap', beta: 1.28, dailyAlpha: -0.0003, idioSigma: 0.0125, launchMonthsAgo: 60, basePrice: 119, aumCr: 5700 },
  { schemeCode: 500304, schemeName: 'Axis Small Cap Fund', amcName: 'Axis Asset Management Company', category: 'Small Cap', beta: 1.30, dailyAlpha: 0.0004, idioSigma: 0.0115, launchMonthsAgo: 66, basePrice: 88, aumCr: 6300 },
  { schemeCode: 500305, schemeName: 'DSP Small Cap Fund', amcName: 'DSP Investment Managers', category: 'Small Cap', beta: 1.32, dailyAlpha: -0.0001, idioSigma: 0.0140, launchMonthsAgo: 84, basePrice: 155, aumCr: 3400 },
  { schemeCode: 500306, schemeName: 'quant Small Cap Fund', amcName: 'quant Money Managers', category: 'Small Cap', beta: 1.44, dailyAlpha: 0.0009, idioSigma: 0.0160, launchMonthsAgo: 90, basePrice: 210, aumCr: 8900 },
  { schemeCode: 500307, schemeName: 'Tata Small Cap Fund', amcName: 'Tata Asset Management', category: 'Small Cap', beta: 1.25, dailyAlpha: 0.0002, idioSigma: 0.0118, launchMonthsAgo: 42, basePrice: 32, aumCr: 4100 },
  { schemeCode: 500308, schemeName: 'Canara Robeco Small Cap Fund', amcName: 'Canara Robeco Asset Management', category: 'Small Cap', beta: 1.22, dailyAlpha: -0.0002, idioSigma: 0.0110, launchMonthsAgo: 40, basePrice: 28, aumCr: 12400 },

  // Flexi Cap (9, incl. one deliberately young fund below)
  { schemeCode: 500401, schemeName: 'Parag Parikh Flexi Cap Fund', amcName: 'PPFAS Asset Management', category: 'Flexi Cap', beta: 1.00, dailyAlpha: 0.00005, idioSigma: 0.0035, launchMonthsAgo: 72, basePrice: 210, aumCr: 15000 },
  { schemeCode: 500402, schemeName: 'HDFC Flexi Cap Fund', amcName: 'HDFC Asset Management Company', category: 'Flexi Cap', beta: 0.95, dailyAlpha: 0.00015, idioSigma: 0.0040, launchMonthsAgo: 60, basePrice: 97, aumCr: 7300 },
  { schemeCode: 500403, schemeName: 'UTI Flexi Cap Fund', amcName: 'UTI Asset Management', category: 'Flexi Cap', beta: 1.05, dailyAlpha: -0.00005, idioSigma: 0.0045, launchMonthsAgo: 48, basePrice: 66, aumCr: 5400 },
  { schemeCode: 500404, schemeName: 'Kotak Flexicap Fund', amcName: 'Kotak Mahindra Asset Management', category: 'Flexi Cap', beta: 0.98, dailyAlpha: -0.00002, idioSigma: 0.0038, launchMonthsAgo: 90, basePrice: 87, aumCr: 5600 },
  { schemeCode: 500405, schemeName: 'PGIM India Flexi Cap Fund', amcName: 'PGIM India Asset Management', category: 'Flexi Cap', beta: 1.06, dailyAlpha: 0.0002, idioSigma: 0.0048, launchMonthsAgo: 66, basePrice: 33, aumCr: 6800 },
  { schemeCode: 500406, schemeName: 'Franklin India Flexi Cap Fund', amcName: 'Franklin Templeton Asset Management', category: 'Flexi Cap', beta: 0.93, dailyAlpha: -0.0001, idioSigma: 0.0037, launchMonthsAgo: 96, basePrice: 1650, aumCr: 3300 },
  { schemeCode: 500407, schemeName: 'JM Flexicap Fund', amcName: 'JM Financial Asset Management', category: 'Flexi Cap', beta: 1.09, dailyAlpha: 0.0006, idioSigma: 0.0052, launchMonthsAgo: 84, basePrice: 118, aumCr: 5300 },
  { schemeCode: 500408, schemeName: 'Union Flexi Cap Fund', amcName: 'Union Asset Management', category: 'Flexi Cap', beta: 0.97, dailyAlpha: -0.00018, idioSigma: 0.0041, launchMonthsAgo: 72, basePrice: 44, aumCr: 780 },

  // ELSS (6)
  { schemeCode: 500501, schemeName: 'Axis ELSS Tax Saver Fund', amcName: 'Axis Asset Management Company', category: 'ELSS', beta: 0.98, dailyAlpha: 0.00008, idioSigma: 0.0040, launchMonthsAgo: 96, basePrice: 128, aumCr: 6600 },
  { schemeCode: 500502, schemeName: 'Mirae Asset ELSS Tax Saver Fund', amcName: 'Mirae Asset Investment Managers', category: 'ELSS', beta: 1.02, dailyAlpha: -0.0001, idioSigma: 0.0045, launchMonthsAgo: 72, basePrice: 74, aumCr: 4300 },
  { schemeCode: 500503, schemeName: 'HDFC ELSS Tax Saver Fund', amcName: 'HDFC Asset Management Company', category: 'ELSS', beta: 0.99, dailyAlpha: 0.00002, idioSigma: 0.0038, launchMonthsAgo: 96, basePrice: 1120, aumCr: 8100 },
  { schemeCode: 500504, schemeName: 'Kotak ELSS Tax Saver Fund', amcName: 'Kotak Mahindra Asset Management', category: 'ELSS', beta: 0.96, dailyAlpha: -0.00006, idioSigma: 0.0036, launchMonthsAgo: 96, basePrice: 105, aumCr: 6000 },
  { schemeCode: 500505, schemeName: 'DSP ELSS Tax Saver Fund', amcName: 'DSP Investment Managers', category: 'ELSS', beta: 1.03, dailyAlpha: 0.0001, idioSigma: 0.0042, launchMonthsAgo: 96, basePrice: 132, aumCr: 15100 },
  { schemeCode: 500506, schemeName: 'quant ELSS Tax Saver Fund', amcName: 'quant Money Managers', category: 'ELSS', beta: 1.10, dailyAlpha: 0.0007, idioSigma: 0.0050, launchMonthsAgo: 96, basePrice: 380, aumCr: 11200 },

  // Technology (5)
  { schemeCode: 500601, schemeName: 'ICICI Prudential Technology Fund', amcName: 'ICICI Prudential Asset Management', category: 'Technology', beta: 1.30, dailyAlpha: 0.0008, idioSigma: 0.0160, launchMonthsAgo: 60, basePrice: 45, aumCr: 2200 },
  { schemeCode: 500611, schemeName: 'Aditya Birla Sun Life Digital India Fund', amcName: 'Aditya Birla Sun Life Asset Management', category: 'Technology', beta: 1.22, dailyAlpha: -0.0002, idioSigma: 0.0150, launchMonthsAgo: 96, basePrice: 135, aumCr: 4800 },
  { schemeCode: 500612, schemeName: 'Tata Digital India Fund', amcName: 'Tata Asset Management', category: 'Technology', beta: 1.28, dailyAlpha: 0.0004, idioSigma: 0.0155, launchMonthsAgo: 66, basePrice: 42, aumCr: 9200 },
  { schemeCode: 500613, schemeName: 'SBI Technology Opportunities Fund', amcName: 'SBI Funds Management', category: 'Technology', beta: 1.18, dailyAlpha: -0.0005, idioSigma: 0.0145, launchMonthsAgo: 96, basePrice: 245, aumCr: 4600 },
  { schemeCode: 500614, schemeName: 'Franklin India Technology Fund', amcName: 'Franklin Templeton Asset Management', category: 'Technology', beta: 1.15, dailyAlpha: -0.0003, idioSigma: 0.0148, launchMonthsAgo: 96, basePrice: 480, aumCr: 1300 },

  // Pharma & Healthcare (6)
  { schemeCode: 500602, schemeName: 'Nippon India Pharma Fund', amcName: 'Nippon India Mutual Fund', category: 'Pharma & Healthcare', beta: 0.60, dailyAlpha: -0.0003, idioSigma: 0.0140, launchMonthsAgo: 48, basePrice: 31, aumCr: 1500 },
  { schemeCode: 500621, schemeName: 'SBI Healthcare Opportunities Fund', amcName: 'SBI Funds Management', category: 'Pharma & Healthcare', beta: 0.68, dailyAlpha: 0.0002, idioSigma: 0.0135, launchMonthsAgo: 96, basePrice: 385, aumCr: 3600 },
  { schemeCode: 500622, schemeName: 'Tata India Pharma & Healthcare Fund', amcName: 'Tata Asset Management', category: 'Pharma & Healthcare', beta: 0.55, dailyAlpha: -0.0004, idioSigma: 0.0138, launchMonthsAgo: 66, basePrice: 26, aumCr: 900 },
  { schemeCode: 500623, schemeName: 'Aditya Birla Sun Life Pharma and Healthcare Fund', amcName: 'Aditya Birla Sun Life Asset Management', category: 'Pharma & Healthcare', beta: 0.62, dailyAlpha: 0.0001, idioSigma: 0.0132, launchMonthsAgo: 42, basePrice: 30, aumCr: 700 },
  { schemeCode: 500624, schemeName: 'UTI Healthcare Fund', amcName: 'UTI Asset Management', category: 'Pharma & Healthcare', beta: 0.58, dailyAlpha: -0.0002, idioSigma: 0.0142, launchMonthsAgo: 96, basePrice: 210, aumCr: 950 },
  { schemeCode: 500625, schemeName: 'Mirae Asset Healthcare Fund', amcName: 'Mirae Asset Investment Managers', category: 'Pharma & Healthcare', beta: 0.65, dailyAlpha: 0.0003, idioSigma: 0.0130, launchMonthsAgo: 60, basePrice: 27, aumCr: 1200 },

  // Power & Energy (5)
  { schemeCode: 500603, schemeName: 'DSP Natural Resources and New Energy Fund', amcName: 'DSP Investment Managers', category: 'Power & Energy', beta: 1.10, dailyAlpha: -0.0004, idioSigma: 0.0150, launchMonthsAgo: 36, basePrice: 22, aumCr: 1200 },
  { schemeCode: 500631, schemeName: 'Tata Resources & Energy Fund', amcName: 'Tata Asset Management', category: 'Power & Energy', beta: 1.05, dailyAlpha: 0.0002, idioSigma: 0.0145, launchMonthsAgo: 66, basePrice: 32, aumCr: 850 },
  { schemeCode: 500632, schemeName: 'Nippon India Power & Infra Fund', amcName: 'Nippon India Mutual Fund', category: 'Power & Energy', beta: 1.18, dailyAlpha: 0.0006, idioSigma: 0.0160, launchMonthsAgo: 96, basePrice: 335, aumCr: 6600 },
  { schemeCode: 500633, schemeName: 'ICICI Prudential Infrastructure Fund', amcName: 'ICICI Prudential Asset Management', category: 'Power & Energy', beta: 1.12, dailyAlpha: -0.0001, idioSigma: 0.0155, launchMonthsAgo: 96, basePrice: 195, aumCr: 5900 },
  { schemeCode: 500634, schemeName: 'Aditya Birla Sun Life Infrastructure Fund', amcName: 'Aditya Birla Sun Life Asset Management', category: 'Power & Energy', beta: 1.15, dailyAlpha: -0.0003, idioSigma: 0.0158, launchMonthsAgo: 96, basePrice: 92, aumCr: 1400 },

  // Sectoral-Thematic (8) — banking/consumption/MNC/FMCG themes, i.e.
  // sectoral funds outside the specific Technology/Pharma/Power buckets
  { schemeCode: 500641, schemeName: 'ICICI Prudential Banking and Financial Services Fund', amcName: 'ICICI Prudential Asset Management', category: 'Sectoral-Thematic', beta: 1.20, dailyAlpha: -0.0002, idioSigma: 0.0130, launchMonthsAgo: 96, basePrice: 118, aumCr: 8300 },
  { schemeCode: 500642, schemeName: 'Nippon India Banking & Financial Services Fund', amcName: 'Nippon India Mutual Fund', category: 'Sectoral-Thematic', beta: 1.17, dailyAlpha: 0.0003, idioSigma: 0.0125, launchMonthsAgo: 96, basePrice: 465, aumCr: 6100 },
  { schemeCode: 500643, schemeName: 'SBI Banking & Financial Services Fund', amcName: 'SBI Funds Management', category: 'Sectoral-Thematic', beta: 1.15, dailyAlpha: 0.0001, idioSigma: 0.0120, launchMonthsAgo: 84, basePrice: 38, aumCr: 5700 },
  { schemeCode: 500644, schemeName: 'Aditya Birla Sun Life Banking and Financial Services Fund', amcName: 'Aditya Birla Sun Life Asset Management', category: 'Sectoral-Thematic', beta: 1.19, dailyAlpha: -0.0004, idioSigma: 0.0128, launchMonthsAgo: 90, basePrice: 46, aumCr: 3000 },
  { schemeCode: 500645, schemeName: 'Tata India Consumer Fund', amcName: 'Tata Asset Management', category: 'Sectoral-Thematic', beta: 0.88, dailyAlpha: 0.0002, idioSigma: 0.0110, launchMonthsAgo: 66, basePrice: 42, aumCr: 1900 },
  { schemeCode: 500646, schemeName: 'Aditya Birla Sun Life MNC Fund', amcName: 'Aditya Birla Sun Life Asset Management', category: 'Sectoral-Thematic', beta: 0.82, dailyAlpha: -0.0001, idioSigma: 0.0100, launchMonthsAgo: 96, basePrice: 1080, aumCr: 3400 },
  { schemeCode: 500647, schemeName: 'ICICI Prudential FMCG Fund', amcName: 'ICICI Prudential Asset Management', category: 'Sectoral-Thematic', beta: 0.78, dailyAlpha: -0.0002, idioSigma: 0.0095, launchMonthsAgo: 96, basePrice: 545, aumCr: 1400 },
  { schemeCode: 500648, schemeName: 'SBI Consumption Opportunities Fund', amcName: 'SBI Funds Management', category: 'Sectoral-Thematic', beta: 0.90, dailyAlpha: 0.0004, idioSigma: 0.0115, launchMonthsAgo: 96, basePrice: 305, aumCr: 2300 },

  // Hybrid (6)
  { schemeCode: 500701, schemeName: 'ICICI Prudential Balanced Advantage Fund', amcName: 'ICICI Prudential Asset Management', category: 'Hybrid', beta: 0.55, dailyAlpha: 0.0001, idioSigma: 0.0040, launchMonthsAgo: 72, basePrice: 58, aumCr: 4800 },
  { schemeCode: 500702, schemeName: 'HDFC Hybrid Equity Fund', amcName: 'HDFC Asset Management Company', category: 'Hybrid', beta: 0.50, dailyAlpha: 0.00005, idioSigma: 0.0035, launchMonthsAgo: 60, basePrice: 41, aumCr: 3900 },
  { schemeCode: 500703, schemeName: 'SBI Equity Hybrid Fund', amcName: 'SBI Funds Management', category: 'Hybrid', beta: 0.60, dailyAlpha: 0.0001, idioSigma: 0.0042, launchMonthsAgo: 96, basePrice: 245, aumCr: 76000 },
  { schemeCode: 500704, schemeName: 'ICICI Prudential Equity & Debt Fund', amcName: 'ICICI Prudential Asset Management', category: 'Hybrid', beta: 0.63, dailyAlpha: 0.0003, idioSigma: 0.0045, launchMonthsAgo: 96, basePrice: 385, aumCr: 39000 },
  { schemeCode: 500705, schemeName: 'Canara Robeco Equity Hybrid Fund', amcName: 'Canara Robeco Asset Management', category: 'Hybrid', beta: 0.58, dailyAlpha: -0.00005, idioSigma: 0.0038, launchMonthsAgo: 96, basePrice: 340, aumCr: 10500 },
  { schemeCode: 500706, schemeName: 'HDFC Balanced Advantage Fund', amcName: 'HDFC Asset Management Company', category: 'Hybrid', beta: 0.57, dailyAlpha: 0.0002, idioSigma: 0.0041, launchMonthsAgo: 96, basePrice: 495, aumCr: 95000 },

  // Multi Asset (7) — diversified across equity/debt/gold, so lower beta
  // and lower idiosyncratic volatility than pure equity funds.
  { schemeCode: 500901, schemeName: 'ICICI Prudential Multi-Asset Fund', amcName: 'ICICI Prudential Asset Management', category: 'Multi Asset', beta: 0.40, dailyAlpha: 0.00006, idioSigma: 0.0030, launchMonthsAgo: 84, basePrice: 95, aumCr: 5200 },
  { schemeCode: 500902, schemeName: 'HDFC Multi-Asset Fund', amcName: 'HDFC Asset Management Company', category: 'Multi Asset', beta: 0.38, dailyAlpha: 0.00002, idioSigma: 0.0028, launchMonthsAgo: 96, basePrice: 78, aumCr: 3600 },
  { schemeCode: 500903, schemeName: 'SBI Multi Asset Allocation Fund', amcName: 'SBI Funds Management', category: 'Multi Asset', beta: 0.42, dailyAlpha: 0.0001, idioSigma: 0.0032, launchMonthsAgo: 96, basePrice: 62, aumCr: 6800 },
  { schemeCode: 500904, schemeName: 'Axis Multi Asset Allocation Fund', amcName: 'Axis Asset Management Company', category: 'Multi Asset', beta: 0.35, dailyAlpha: -0.00004, idioSigma: 0.0027, launchMonthsAgo: 96, basePrice: 19, aumCr: 1200 },
  { schemeCode: 500905, schemeName: 'quant Multi Asset Allocation Fund', amcName: 'quant Money Managers', category: 'Multi Asset', beta: 0.48, dailyAlpha: 0.0004, idioSigma: 0.0034, launchMonthsAgo: 96, basePrice: 105, aumCr: 2900 },
  { schemeCode: 500906, schemeName: 'Tata Multi Asset Allocation Fund', amcName: 'Tata Asset Management', category: 'Multi Asset', beta: 0.36, dailyAlpha: -0.00002, idioSigma: 0.0026, launchMonthsAgo: 60, basePrice: 17, aumCr: 3300 },
  { schemeCode: 500907, schemeName: 'Nippon India Multi Asset Allocation Fund', amcName: 'Nippon India Mutual Fund', category: 'Multi Asset', beta: 0.44, dailyAlpha: 0.0002, idioSigma: 0.0031, launchMonthsAgo: 54, basePrice: 15, aumCr: 2100 },

  // Younger than 6 months: demonstrates the leaderboard-exclusion rule
  // (Section 5.1) while remaining searchable/comparable.
  { schemeCode: 500801, schemeName: 'HSBC Flexi Cap Fund', amcName: 'HSBC Asset Management (India)', category: 'Flexi Cap', beta: 1.00, dailyAlpha: 0.0002, idioSigma: 0.0050, launchMonthsAgo: 3, basePrice: 10, aumCr: 450 },
];

function mulberry32(seed) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNormal(rand) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function businessDaysBetween(start, end) {
  const days = [];
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);
  const last = new Date(end);
  last.setHours(0, 0, 0, 0);
  while (cursor <= last) {
    if (!isWeekend(cursor)) days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function generateNiftySeries(businessDays, rand) {
  const closingValues = [];
  const dailyReturns = [];
  let value = 24000;
  for (let i = 0; i < businessDays.length; i += 1) {
    if (i === 0) {
      closingValues.push(value);
      dailyReturns.push(0);
      continue;
    }
    const dailyReturn = 0.0004 + 0.008 * randNormal(rand); // slight positive drift, ~0.8% daily vol
    value *= 1 + dailyReturn;
    closingValues.push(value);
    dailyReturns.push(dailyReturn);
  }
  return { closingValues, dailyReturns };
}

function generateFundSeries(def, niftyDailyReturns, rand) {
  const navValues = [];
  let nav = def.basePrice;
  for (let i = 0; i < niftyDailyReturns.length; i += 1) {
    if (i === 0) {
      navValues.push(nav);
      continue;
    }
    const idiosyncratic = def.idioSigma * randNormal(rand);
    const dailyReturn = def.dailyAlpha + def.beta * niftyDailyReturns[i] + idiosyncratic;
    nav *= 1 + dailyReturn;
    navValues.push(nav);
  }
  return navValues;
}

let cachedDataset = null;

function buildDataset() {
  const rand = mulberry32(Date.now() % 2147483647);
  const endDate = new Date();
  endDate.setHours(0, 0, 0, 0);
  const startDate = subtractMonths(endDate, GENERATION_WINDOW_MONTHS);
  const businessDays = businessDaysBetween(startDate, endDate);

  const { closingValues, dailyReturns: niftyDailyReturns } = generateNiftySeries(businessDays, rand);

  const fundSeries = new Map();
  for (const def of FUND_DEFINITIONS) {
    fundSeries.set(def.schemeCode, generateFundSeries(def, niftyDailyReturns, rand));
  }

  return { businessDays, closingValues, fundSeries };
}

function getDataset() {
  if (!cachedDataset) cachedDataset = buildDataset();
  return cachedDataset;
}

async function fetchSchemeMaster() {
  const now = new Date();
  return FUND_DEFINITIONS.map((def) => ({
    schemeCode: def.schemeCode,
    schemeName: def.schemeName,
    amcName: def.amcName,
    category: def.category,
    planType: 'Direct',
    optionType: 'Growth',
    launchDate: subtractMonths(now, def.launchMonthsAgo),
    aumCr: def.aumCr,
    schemeType: 'Open Ended Schemes',
  }));
}

async function fetchNavHistory({ schemeCode, startDate, endDate }) {
  const { businessDays, fundSeries } = getDataset();
  const values = fundSeries.get(schemeCode);
  if (!values) return [];
  const records = [];
  for (let i = 0; i < businessDays.length; i += 1) {
    const day = businessDays[i];
    if (day >= startDate && day <= endDate) {
      records.push({ navDate: day, navValue: Number(values[i].toFixed(4)) });
    }
  }
  return records;
}

async function fetchNiftyHistory({ startDate, endDate }) {
  const { businessDays, closingValues } = getDataset();
  const records = [];
  for (let i = 0; i < businessDays.length; i += 1) {
    const day = businessDays[i];
    if (day >= startDate && day <= endDate) {
      records.push({ tradeDate: day, closingValue: Number(closingValues[i].toFixed(2)) });
    }
  }
  return records;
}

module.exports = { fetchSchemeMaster, fetchNavHistory, fetchNiftyHistory, GENERATION_WINDOW_MONTHS };
