const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, num, sumRows } = require('../utils/dataLoader');

// GET /api/commercial/kpis?wilaya=Alger
router.get('/kpis', async (req, res) => {
  try {
    const data = await loadCSV('fact_sales_by_wilaya.csv');
    const rows = filterByWilaya(data, req.query.wilaya);
    const btsData = await loadCSV('bts_counts_by_wilaya.csv');
    const posByWilaya = new Map(btsData.map(r => [r.wilaya_name, num(r.total_pos)]));
    const weightedAvg = (key) => {
      const weighted = rows.reduce((a, r) => a + num(r[key]) * (posByWilaya.get(r.wilaya_name) || 0), 0);
      const weight = rows.reduce((a, r) => a + (posByWilaya.get(r.wilaya_name) || 0), 0);
      return weight ? weighted / weight : (rows.length ? sumRows(rows, key) / rows.length : 0);
    };

    res.json({
      total_sales: parseFloat(sumRows(rows, 'total_sales').toFixed(6)),
      sales_per_pos: Math.round(weightedAvg('sales_per_pos')),
      same_day_activation_rate: parseFloat(weightedAvg('same_day_activation_rate').toFixed(2)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/commercial/sales-by-wilaya?wilaya=Alger
// When a wilaya is selected, show top wilayas sorted desc (highlight selected)
router.get('/sales-by-wilaya', async (req, res) => {
  try {
    const data   = await loadCSV('fact_sales_by_wilaya.csv');
    const wilaya = req.query.wilaya;

    const rows = filterByWilaya(data, wilaya);
    const sorted = [...rows]
      .sort((a, b) => num(b.total_sales) - num(a.total_sales))
      .slice(0, (!wilaya || wilaya === 'all') ? 15 : rows.length)
      .map(r => ({
        wilaya_name: r.wilaya_name,
        total_sales: parseFloat(num(r.total_sales).toFixed(6)),
        highlighted: false,
      }));

    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/commercial/top-pos?wilaya=Alger
router.get('/top-pos', async (req, res) => {
  try {
    const data = await loadCSV('fact_sales_top_pos.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    const sorted = [...rows]
      .sort((a, b) => num(b.sales_amount) - num(a.sales_amount))
      .slice(0, 10)
      .map(r => ({
        pdv_subno:    r.pdv_subno,
        sales_amount: Math.round(num(r.sales_amount)),
      }));

    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
