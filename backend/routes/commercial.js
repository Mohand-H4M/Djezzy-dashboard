/*
   routes/commercial.js  –  Routes API de la page Commercial Performance
   Endpoints disponibles :
     GET /api/commercial/kpis            -> 3 KPIs commerciaux
     GET /api/commercial/sales-by-wilaya -> ventes par wilaya (top 15)
     GET /api/commercial/top-pos         -> top 10 points de vente (POS)

   Paramètre commun : ?wilaya=Alger  (ou 'all' / absent = toutes les wilayas)
*/

const express = require('express');
const router  = express.Router();
const { loadCSV, filterByWilaya, num, sumRows } = require('../utils/dataLoader');

// GET /api/commercial/kpis
// Retourne les 3 KPIs affichés en haut de la page Commercial :
//   - total_sales               : montant total des ventes
//   - sales_per_pos             : ventes moyennes par point de vente
//   - same_day_activation_rate  : % d'activations effectuées le jour même
//
// sales_per_pos et same_day_activation_rate sont calculés en moyenne pondérée
// par le nombre de POS de chaque wilaya (pour éviter qu'une petite wilaya
// avec un bon taux biaise la moyenne nationale).
router.get('/kpis', async (req, res) => {
  try {
    const data = await loadCSV('fact_sales_by_wilaya.csv');
    const rows = filterByWilaya(data, req.query.wilaya);

    // Charge le nombre de POS par wilaya pour pondérer les moyennes
    const btsData = await loadCSV('bts_counts_by_wilaya.csv');
    const posByWilaya = new Map(btsData.map(r => [r.wilaya_name, num(r.total_pos)]));

    // Moyenne pondérée par le nombre de POS de la wilaya
    const weightedAvg = (key) => {
      const weighted = rows.reduce((a, r) => a + num(r[key]) * (posByWilaya.get(r.wilaya_name) || 0), 0);
      const weight   = rows.reduce((a, r) => a + (posByWilaya.get(r.wilaya_name) || 0), 0);
      // Si aucun poids disponible, retombe sur la moyenne simple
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

// ── GET /api/commercial/sales-by-wilaya ───────────────────────────────────────
// Retourne le top 15 des wilayas par montant de ventes, triées décroissant.
// Utilisé pour le graphique en barres "Ventes par Wilaya".
// Toujours 15 wilayas affichées — la wilaya sélectionnée est mise en valeur (highlighted).
router.get('/sales-by-wilaya', async (req, res) => {
  try {
    const data = await loadCSV('fact_sales_by_wilaya.csv');
    const wilaya = req.query.wilaya;

    const rows = filterByWilaya(data, wilaya);
    const sorted = [...rows]
      .sort((a, b) => num(b.total_sales) - num(a.total_sales))
      // Top 15 si toutes wilayas, sinon toutes les lignes de la wilaya choisie
      .slice(0, (!wilaya || wilaya === 'all') ? 15 : rows.length)
      .map(r => ({
        wilaya_name: r.wilaya_name,
        total_sales: parseFloat(num(r.total_sales).toFixed(6)),
        highlighted: false, // la mise en valeur se fait côté frontend
      }));

    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/commercial/top-pos ───────────────────────────────────────────────
// Retourne le top 10 des points de vente (POS) par montant de ventes.
// Toujours top 10 sur l'ensemble des données (pas de filtre par wilaya).
// La wilaya sélectionnée est mise en valeur (highlighted: true) côté frontend.
router.get('/top-pos', async (req, res) => {
  try {
    const data   = await loadCSV('fact_sales_top_pos.csv');
    const wilaya = req.query.wilaya;

    // Tri global : pas de filterByWilaya ici — on veut toujours les 10 meilleurs
    const sorted = [...data]
      .sort((a, b) => num(b.sales_amount) - num(a.sales_amount))
      .slice(0, 10)
      .map(r => ({
        pdv_subno: r.pdv_subno,
        wilaya_name: r.wilaya_name,
        sales_amount: Math.round(num(r.sales_amount)),
        // Met en valeur le POS si sa wilaya correspond au filtre actif
        highlighted:  (!wilaya || wilaya === 'all') ? false : r.wilaya_name === wilaya,
      }));

    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
