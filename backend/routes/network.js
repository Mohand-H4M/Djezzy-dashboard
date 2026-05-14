const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, num, weightedAvgRows } = require('../utils/dataLoader');

// GET /api/network/kpis?wilaya=Alger
router.get('/kpis', async (req, res) => {
  try {
    const data = await loadCSV('bts_counts_by_wilaya.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    res.json({
      avg_traffic_per_user: parseFloat(weightedAvgRows(rows, 'avg_traffic_per_user', 'number_of_bts').toFixed(2)),
      cdr:                  parseFloat(weightedAvgRows(rows, 'cdr', 'number_of_bts').toFixed(2)),
      cssr:                 parseFloat(weightedAvgRows(rows, 'cssr', 'number_of_bts').toFixed(2)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/network/traffic-monthly?wilaya=Alger
router.get('/traffic-monthly', async (req, res) => {
  try {
    const data = await loadCSV('fact_quality_monthly.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    const monthMap = {};
    rows.forEach(r => {
      if (!monthMap[r.month]) monthMap[r.month] = { sum: 0, count: 0 };
      monthMap[r.month].sum   += num(r.avg_traffic_per_user);
      monthMap[r.month].count += 1;
    });

    // Sort months chronologically (format: "Jan 01", "Feb 01", etc.)
    const months = Object.keys(monthMap).sort((a, b) => new Date(a + ' 2024') - new Date(b + ' 2024'));
    res.json(months.map(m => ({
      month: m,
      value: parseFloat((monthMap[m].sum / monthMap[m].count).toFixed(2)),
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/network/cdr-monthly?wilaya=Alger
router.get('/cdr-monthly', async (req, res) => {
  try {
    const data = await loadCSV('fact_quality_monthly.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    const monthMap = {};
    rows.forEach(r => {
      if (!monthMap[r.month]) monthMap[r.month] = { sum: 0, count: 0 };
      monthMap[r.month].sum   += num(r.cdr);
      monthMap[r.month].count += 1;
    });

    // Sort months chronologically (format: "Jan 01", "Feb 01", etc.)
    const months = Object.keys(monthMap).sort((a, b) => new Date(a + ' 2024') - new Date(b + ' 2024'));
    res.json(months.map(m => ({
      month: m,
      value: parseFloat((monthMap[m].sum / monthMap[m].count).toFixed(2)),
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/network/technology?wilaya=Alger
router.get('/technology', async (req, res) => {
  try {
    const data = await loadCSV('dim_bts_technology.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    const techMap = {};
    rows.forEach(r => {
      techMap[r.technology] = (techMap[r.technology] || 0) + num(r.count);
    });

    res.json(Object.entries(techMap).map(([tech, count]) => ({ tech, count })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/network/risk-probability?wilaya=Alger
router.get('/risk-probability', async (req, res) => {
  try {
    const data = await loadCSV('ml_predictions.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    const riskMap = {};
    const cntMap  = {};
    rows.forEach(r => {
      const k = r.risk_level;
      const count = num(r.count_pos) || 1;
      riskMap[k] = (riskMap[k] || 0) + num(r.avg_probability) * count;
      cntMap[k]  = (cntMap[k]  || 0) + count;
    });

    res.json(
      Object.keys(riskMap).map(k => ({
        level: k,
        avg_probability: parseFloat((riskMap[k] / cntMap[k]).toFixed(3)),
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
