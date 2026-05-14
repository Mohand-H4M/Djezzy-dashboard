const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, sumRows, weightedAvgRows } = require('../utils/dataLoader');

const MONTH_ORDER = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getMonthName(value) {
  return String(value || '').trim().slice(0, 3);
}

// GET /api/home/wilayas – list of all available wilayas
router.get('/wilayas', async (req, res) => {
  try {
    const data    = await loadCSV('bts_counts_by_wilaya.csv');
    const wilayas = data.map(r => ({ name: r.wilaya_name, region: r.region }));
    res.json(wilayas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/home/kpis?wilaya=Alger
router.get('/kpis', async (req, res) => {
  try {
    const data    = await loadCSV('bts_counts_by_wilaya.csv');
    const rows    = filterByWilaya(data, req.query.wilaya);

    // activation_amount : sum from fact_activations_monthly.csv
    const actData = await loadCSV('fact_activations_monthly.csv');
    const actRows = filterByWilaya(actData, req.query.wilaya);
    const activation_amount = sumRows(actRows, 'activation_amount');

    res.json({
      number_of_bts:           Math.round(sumRows(rows, 'number_of_bts')),
      activation_amount:       parseFloat(activation_amount.toFixed(2)),
      activation_transactions: Math.round(sumRows(rows, 'activation_transactions')),
      total_traffic_gb:        Math.round(sumRows(rows, 'total_traffic_gb')),
      total_refill_amount:     Math.round(sumRows(rows, 'total_refill_amount')),
      availability_rate:       parseFloat(weightedAvgRows(rows, 'availability_rate', 'number_of_bts').toFixed(2)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/home/activation-monthly?wilaya=Alger
router.get('/activation-monthly', async (req, res) => {
  try {
    const data = await loadCSV('fact_activations_monthly.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    // Power BI uses activation_transaction_date.Date Hierarchy.Month,
    // so aggregate every year into the same calendar month.
    const monthMap = {};
    rows.forEach(r => {
      const month = getMonthName(r.month);
      if (!MONTH_ORDER.includes(month)) return;
      monthMap[month] = (monthMap[month] || 0) + parseFloat(r.activation_amount || 0);
    });

    res.json(MONTH_ORDER.map(m => ({
      month: m,
      value: parseFloat((monthMap[m] || 0).toFixed(2)),
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/home/traffic-monthly?wilaya=Alger
router.get('/traffic-monthly', async (req, res) => {
  try {
    const data = await loadCSV('fact_traffic_monthly.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    const monthMap = {};
    rows.forEach(r => {
      monthMap[r.month] = (monthMap[r.month] || 0) + parseFloat(r.total_traffic_gb || 0);
    });

    // Sort months chronologically (format: "Jan 01", "Feb 01", etc.)
    const months = Object.keys(monthMap).sort((a, b) => new Date(a + ' 2024') - new Date(b + ' 2024'));
    res.json(months.map(m => ({
      month: m,
      value: parseFloat((monthMap[m] || 0).toFixed(2)),
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
