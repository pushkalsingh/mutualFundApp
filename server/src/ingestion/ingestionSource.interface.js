/**
 * Contract every ingestion source must implement. Swapping the source
 * object passed into ingestSchemeMaster/ingestNavHistory/ingestNiftyHistory
 * is the only change needed to plug in a real data source later (e.g. AMFI
 * NAV flat files, NSE index history) — models, analytics, and the API never
 * change.
 *
 * @typedef {Object} SchemeMasterRecord
 * @property {number} schemeCode
 * @property {string} schemeName
 * @property {string} amcName
 * @property {string} category
 * @property {string} planType
 * @property {string} optionType
 * @property {Date} launchDate
 * @property {number} [aumCr]
 *
 * @typedef {Object} NavRecord
 * @property {Date} navDate
 * @property {number} navValue
 *
 * @typedef {Object} NiftyRecord
 * @property {Date} tradeDate
 * @property {number} closingValue
 *
 * @typedef {Object} IngestionSource
 * @property {() => Promise<SchemeMasterRecord[]>} fetchSchemeMaster
 * @property {(args: {schemeCode: number, startDate: Date, endDate: Date}) => Promise<NavRecord[]>} fetchNavHistory
 * @property {(args: {startDate: Date, endDate: Date}) => Promise<NiftyRecord[]>} fetchNiftyHistory
 */

module.exports = {};
