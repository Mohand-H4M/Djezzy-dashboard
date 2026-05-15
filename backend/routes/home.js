const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, sumRows, weightedAvgRows } = require('../utils/dataLoader');

const MONTH_ORDER = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function getMonthName(value) {
  return String(value || '').trim().slice(0, 3);
}

// GET /api/home/wilayas
router.get('/wilayas', async function(req, res) {
  try {
    var data    = await loadCSV('bts_counts_by_wilaya.csv');
    var wilayas = data.map(function(r) { return { name: r.wilaya_name, region: r.region }; });
    res.json(wilayas);
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// GET /api/home/kpis
router.get('/kpis', async function(req, res) {
  try {
    var data    = await loadCSV('bts_counts_by_wilaya.csv');
    var rows    = filterByWilaya(data, req.query.wilaya);
    var actData = await loadCSV('fact_activations_monthly.csv');
    var actRows = filterByWilaya(actData, req.query.wilaya);
    var activation_amount = sumRows(actRows, 'activation_amount');
    res.json({
      number_of_bts:           Math.round(sumRows(rows, 'number_of_bts')),
      activation_amount:       parseFloat(activation_amount.toFixed(2)),
      activation_transactions: Math.round(sumRows(rows, 'activation_transactions')),
      total_traffic_gb:        Math.round(sumRows(rows, 'total_traffic_gb')),
      total_refill_amount:     Math.round(sumRows(rows, 'total_refill_amount')),
      availability_rate:       parseFloat(weightedAvgRows(rows, 'availability_rate', 'number_of_bts').toFixed(2)),
    });
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// GET /api/home/activation-monthly
router.get('/activation-monthly', async function(req, res) {
  try {
    var data = await loadCSV('fact_activations_monthly.csv');
    var rows = filterByWilaya(data, req.query.wilaya);
    var monthMap = {};
    rows.forEach(function(r) {
      var month = getMonthName(r.month);
      if (!MONTH_ORDER.includes(month)) return;
      monthMap[month] = (monthMap[month] || 0) + parseFloat(r.activation_amount || 0);
    });
    res.json(MONTH_ORDER.map(function(m) {
      return { month: m, value: parseFloat((monthMap[m] || 0).toFixed(2)) };
    }));
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// GET /api/home/traffic-monthly
router.get('/traffic-monthly', async function(req, res) {
  try {
    var data = await loadCSV('fact_traffic_monthly.csv');
    var rows = filterByWilaya(data, req.query.wilaya);
    var monthMap = {};
    rows.forEach(function(r) {
      monthMap[r.month] = (monthMap[r.month] || 0) + parseFloat(r.total_traffic_gb || 0);
    });
    var months = Object.keys(monthMap).sort(function(a, b) {
      return new Date(a + ' 2024') - new Date(b + ' 2024');
    });
    res.json(months.map(function(m) {
      return { month: m, value: parseFloat((monthMap[m] || 0).toFixed(2)) };
    }));
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// Coordonnees centres wilayas
var COORDS = {
  'Adrar':[27.87,-0.29],'Ain Defla':[36.27,1.97],'Ain Temouchent':[35.29,-1.14],
  'Alger':[36.74,3.06],'Annaba':[36.90,7.77],'Batna':[35.56,6.17],
  'Bechar':[31.62,-2.22],'Bejaia':[36.75,5.08],'Beni Abbes':[30.13,-2.17],
  'Biskra':[34.85,5.73],'Blida':[36.47,2.83],'Bordj Badji Mokhtar':[21.33,0.95],
  'Bordj Bou Arreridj':[36.07,4.76],'Bouira':[36.37,3.90],'Boumerdes':[36.76,3.48],
  'Chlef':[36.16,1.33],'Constantine':[36.36,6.61],'Djanet':[24.56,9.49],
  'Djelfa':[34.67,3.27],'El Bayadh':[33.68,1.02],'El Meghaier':[33.93,5.92],
  'El Meniaa':[30.58,2.88],'El Oued':[33.37,6.87],'El Tarf':[36.77,8.31],
  'Ghardaia':[32.49,3.67],'Guelma':[36.46,7.43],'Illizi':[26.48,8.48],
  'In Guezzam':[19.57,5.77],'In Salah':[27.21,2.47],'Jijel':[36.82,5.77],
  'Khenchela':[35.43,7.14],'Laghouat':[33.80,2.87],'MSila':[35.70,4.54],
  'Mascara':[35.39,0.14],'Medea':[36.27,2.75],'Mila':[36.45,6.27],
  'Mostaganem':[35.93,0.09],'Naama':[33.27,-0.31],'Oran':[35.70,-0.63],
  'Ouargla':[31.95,5.33],'Ouled Djellal':[34.42,5.07],'Oum El Bouaghi':[35.87,7.11],
  'Relizane':[35.74,0.56],'Saida':[34.83,0.15],'Setif':[36.19,5.41],
  'Sidi Bel Abbes':[35.19,-0.63],'Skikda':[36.88,6.91],'Souk Ahras':[36.28,7.95],
  'Tamanrasset':[22.79,5.52],'Tebessa':[35.40,8.12],'Tiaret':[35.37,1.32],
  'Timimoun':[29.26,0.23],'Tindouf':[27.67,-8.13],'Tipaza':[36.59,2.45],
  'Tissemsilt':[35.61,1.81],'Tizi Ouzou':[36.72,4.05],'Tlemcen':[34.88,-1.32],
  'Touggourt':[33.10,6.07],
};

// GET /api/home/map-data
router.get('/map-data', async function(req, res) {
  try {
    var data = await loadCSV('bts_counts_by_wilaya.csv');
    var result = data.map(function(r) {
      var c = COORDS[r.wilaya_name];
      return {
        wilaya:            r.wilaya_name,
        region:            r.region,
        number_of_bts:     parseInt(r.number_of_bts)      || 0,
        availability_rate: parseFloat(r.availability_rate) || 0,
        total_traffic_gb:  parseFloat(r.total_traffic_gb)  || 0,
        lat: c ? c[0] : null,
        lng: c ? c[1] : null,
      };
    }).filter(function(r) { return r.lat !== null; });
    res.json(result);
  } catch(err) { res.status(500).json({ error: err.message }); }
});

// GET /api/home/wilayas-geo  – GeoJSON delimitations des wilayas
var geoJsonCache = null;
var GEO_URLS = [
  'https://raw.githubusercontent.com/wmgeolab/geoBoundaries/main/releaseData/gbOpen/DZA/ADM1/geoBoundaries-DZA-ADM1_simplified.geojson',
  'https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_DZA_1.json',
];

router.get('/wilayas-geo', async function(req, res) {
  if (geoJsonCache) return res.json(geoJsonCache);
  for (var i = 0; i < GEO_URLS.length; i++) {
    try {
      var resp = await fetch(GEO_URLS[i], { signal: AbortSignal.timeout(12000) });
      if (resp.ok) {
        geoJsonCache = await resp.json();
        console.log('[GeoJSON] Charge depuis', GEO_URLS[i]);
        return res.json(geoJsonCache);
      }
    } catch(e) {
      console.warn('[GeoJSON] Echec source', i, ':', e.message);
    }
  }
  res.status(503).json({ error: 'GeoJSON non disponible – verifiez la connexion internet' });
});

module.exports = router;

// GET /api/home/geo-debug – compare noms GeoJSON vs noms CSV
router.get('/geo-debug', async function(req, res) {
  try {
    if (!geoJsonCache) {
      return res.status(503).json({ error: 'GeoJSON pas encore charge – visitez /api/home/wilayas-geo dabord' });
    }
    var csvData = await loadCSV('bts_counts_by_wilaya.csv');
    var csvNames = csvData.map(function(r) { return r.wilaya_name; });

    var report = geoJsonCache.features.map(function(f) {
      var p    = f.properties;
      var name = p.shapeName || p.NAME_1 || p.name || p.ADM1_NAME || '?';
      var matched = csvNames.some(function(n) {
        return n.toLowerCase().trim() === name.toLowerCase().trim();
      });
      return { geoName: name, matched: matched };
    });

    var unmatched = report.filter(function(r) { return !r.matched; });
    res.json({
      total: report.length,
      matched: report.length - unmatched.length,
      unmatched: unmatched.map(function(r) { return r.geoName; }),
      all: report
    });
  } catch(err) { res.status(500).json({ error: err.message }); }
});
