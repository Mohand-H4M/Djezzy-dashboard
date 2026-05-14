const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, num, sumRows, weightedAvgRows } = require('../utils/dataLoader');

router.get('/kpis', async (req, res) => {
  try {
    const data = await loadCSV('bts_counts_by_wilaya.csv');
    const rows = filterByWilaya(data, req.query.wilaya);
    const totalPos = sumRows(rows, 'total_pos');
    const predictedInactive = sumRows(rows, 'predicted_inactive_pos');
    const predictedActive = sumRows(rows, 'predicted_active_pos');
    const inactiveRiskRate = totalPos ? (predictedInactive / totalPos) * 100 : 0;
    res.json({
      total_pos:                Math.round(totalPos),
      predicted_inactive_pos:   Math.round(predictedInactive),
      predicted_active_pos:     Math.round(predictedActive),
      inactive_risk_rate:       parseFloat(inactiveRiskRate.toFixed(2)),
      avg_inactive_probability: parseFloat(weightedAvgRows(rows, 'avg_inactive_probability', 'total_pos').toFixed(3)),
    });
  } catch(err){ res.status(500).json({error:err.message}); }
});

router.get('/inactive-by-wilaya', async (req, res) => {
  try {
    const data   = await loadCSV('bts_counts_by_wilaya.csv');
    const wilaya = req.query.wilaya;
    const rows = filterByWilaya(data, wilaya);
    const sorted = [...rows]
      .sort((a,b) => parseFloat(b.predicted_inactive_pos) - parseFloat(a.predicted_inactive_pos))
      .slice(0, (!wilaya || wilaya==='all') ? 15 : rows.length)
      .map(r => ({
        wilaya_name: r.wilaya_name,
        predicted_inactive_pos: Math.round(parseFloat(r.predicted_inactive_pos)),
        highlighted: false,
      }));
    res.json(sorted);
  } catch(err){ res.status(500).json({error:err.message}); }
});

router.get('/status-distribution', async (req, res) => {
  try {
    const data     = await loadCSV('bts_counts_by_wilaya.csv');
    const rows     = filterByWilaya(data, req.query.wilaya);
    const inactive = sumRows(rows, 'predicted_inactive_pos');
    const active   = sumRows(rows, 'predicted_active_pos');
    res.json([
      { status:'Active',   count: Math.round(active)   },
      { status:'Inactive', count: Math.round(inactive) },
    ]);
  } catch(err){ res.status(500).json({error:err.message}); }
});

router.get('/risk-levels', async (req, res) => {
  try {
    const data     = await loadCSV('ml_predictions.csv');
    const rows     = filterByWilaya(data, req.query.wilaya);
    const levelMap = {};
    rows.forEach(r => {
      levelMap[r.risk_level] = (levelMap[r.risk_level]||0) + num(r.count_pos);
    });
    const order = ['Critical','Warning','Normal'];
    res.json(order.map(l => ({ level: l, count: levelMap[l]||0 })));
  } catch(err){ res.status(500).json({error:err.message}); }
});

router.get('/risk-by-region', async (req, res) => {
  try {
    const data  = await loadCSV('ml_predictions.csv');
    const rows  = filterByWilaya(data, req.query.wilaya);
    const pivot = {};
    rows.forEach(r => {
      if(!pivot[r.region]) pivot[r.region] = {Critical:0,Warning:0,Normal:0};
      pivot[r.region][r.risk_level] = (pivot[r.region][r.risk_level]||0) + num(r.count_pos);
    });
    const result = Object.keys(pivot).map(function(region){
      return { region:region, Critical:pivot[region].Critical, Warning:pivot[region].Warning, Normal:pivot[region].Normal };
    });
    res.json(result);
  } catch(err){ res.status(500).json({error:err.message}); }
});

module.exports = router;
