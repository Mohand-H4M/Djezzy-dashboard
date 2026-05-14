const fs   = require('fs');
const path = require('path');
const csv  = require('csv-parser');

const DATA_DIR = path.join(__dirname, '../data');

// In-memory cache – CSVs are loaded once at startup
const cache = {};

/**
 * Load a CSV file and cache it.
 * @param {string} filename – e.g. 'bts_counts_by_wilaya.csv'
 * @returns {Promise<Array<Object>>}
 */
function loadCSV(filename) {
  if (cache[filename]) return Promise.resolve(cache[filename]);

  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(path.join(DATA_DIR, filename))
      .pipe(csv())
      .on('data', row => results.push(row))
      .on('end',  ()  => { cache[filename] = results; resolve(results); })
      .on('error', reject);
  });
}

/**
 * Filter rows by wilaya_name.
 * If wilaya is 'all' or falsy, return all rows unchanged.
 * @param {Array<Object>} data
 * @param {string} wilaya
 * @returns {Array<Object>}
 */
function filterByWilaya(data, wilaya) {
  if (!wilaya || wilaya === 'all') return data;
  return data.filter(row => row.wilaya_name === wilaya);
}

function num(value) {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function sumRows(rows, key) {
  return rows.reduce((total, row) => total + num(row[key]), 0);
}

function avgRows(rows, key) {
  return rows.length ? sumRows(rows, key) / rows.length : 0;
}

function weightedAvgRows(rows, valueKey, weightKey) {
  const weight = sumRows(rows, weightKey);
  if (!weight) return avgRows(rows, valueKey);
  return rows.reduce((total, row) => total + num(row[valueKey]) * num(row[weightKey]), 0) / weight;
}

/**
 * Pre-load all CSV files into the cache so first requests are instant.
 */
async function preloadAll() {
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.csv'));
  await Promise.all(files.map(f => loadCSV(f)));
  console.log(`[DataLoader] Cached ${files.length} CSV files.`);
}

module.exports = { loadCSV, filterByWilaya, preloadAll, num, sumRows, avgRows, weightedAvgRows };
