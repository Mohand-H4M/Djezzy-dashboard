/* HOME PAGE – home.js */

var chartActivation = null;
var chartTraffic    = null;
var leafletMap      = null;
var geoLayer        = null;
var mapStats        = [];

function fmt(n) {
  return Number(n || 0).toLocaleString('fr-DZ');
}

// ── Normalisation noms wilayas (accents, casse, tirets) ──────────────────────
function normName(s) {
  return (s || '').toLowerCase().trim()
    .replace(/[éèê]/g, 'e').replace(/[àâä]/g, 'a').replace(/[îï]/g, 'i')
    .replace(/[ôö]/g, 'o').replace(/[ùûü]/g, 'u')
    .replace(/[\u2019\u2018\u02BC\u2032'`]/g, '')
    .replace(/[-_\.]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// Mapping manuel norm(GeoJSON) → nom CSV exact
// Couvre geoBoundaries (shapeName) ET GADM (NAME_1) ET variantes
var NAME_MAP = {
  // Alger
  'algiers':                    'Alger',
  'alger':                      'Alger',
  // Tamanrasset – orthographe alternative
  'tamanghasset':               'Tamanrasset',
  'tamanrasset':                'Tamanrasset',
  'tamanghasset':               'Tamanrasset',
  // Tizi Ouzou
  'tizi ouzou':                 'Tizi Ouzou',
  'tizi-ouzou':                 'Tizi Ouzou',
  'tizi ouzu':                  'Tizi Ouzou',
  // El Bayadh
  'el bayadh':                  'El Bayadh',
  'el-bayadh':                  'El Bayadh',
  'elbayadh':                   'El Bayadh',
  // Sidi Bel Abbes
  'sidi bel abbes':             'Sidi Bel Abbes',
  'sidi-bel-abbes':             'Sidi Bel Abbes',
  'sidi bel abbes':             'Sidi Bel Abbes',
  // Ain Temouchent
  'ain temouchent':             'Ain Temouchent',
  'ain-temouchent':             'Ain Temouchent',
  'ain temouchent':             'Ain Temouchent',
  // Ain Defla
  'ain defla':                  'Ain Defla',
  'ain-defla':                  'Ain Defla',
  // Bordj Bou Arreridj
  'bordj bou arreridj':         'Bordj Bou Arreridj',
  'bordj-bou-arreridj':         'Bordj Bou Arreridj',
  'bordj bou arreridj':         'Bordj Bou Arreridj',
  // El Tarf
  'el tarf':                    'El Tarf',
  'el-tarf':                    'El Tarf',
  // Souk Ahras
  'souk ahras':                 'Souk Ahras',
  'souk-ahras':                 'Souk Ahras',
  // Oum El Bouaghi
  'oum el bouaghi':             'Oum El Bouaghi',
  'oum-el-bouaghi':             'Oum El Bouaghi',
  // El Oued
  'el oued':                    'El Oued',
  'el-oued':                    'El Oued',
  // MSila
  'msila':                      'MSila',
  // Autres variantes connues
  'bejaia':                     'Bejaia',
  'bouira':                     'Bouira',
  'naama':                      'Naama',
  'naama':                      'Naama',
  'ouled djellal':              'Ouled Djellal',
  'beni abbes':                 'Beni Abbes',
  'el meniaa':                  'El Meniaa',
  'el menea':                   'El Meniaa',
  'el ménéa':                   'El Meniaa',
  'in guezzam':                 'In Guezzam',
  'bordj badji mokhtar':        'Bordj Badji Mokhtar',
  'el mghair':                  'El Meghaier',
  'el mghir':                   'El Meghaier',
  'el mghaier':                 'El Meghaier',
  'el meghaier':                'El Meghaier',
  'algiers':                    'Alger',
};

function btsColor(rate) {
  if (rate >= 98) return '#2ecc71';
  if (rate >= 96) return '#f39c12';
  return '#E13131';
}

function getStats(props) {
  // Essaie plusieurs champs du GeoJSON
  var candidates = [
    props.shapeName, props.NAME_1, props.name,
    props.ADM1_NAME, props.adm1name, props.NAME_FR, props.NAME_AR
  ].filter(Boolean);

  for (var ci = 0; ci < candidates.length; ci++) {
    var name = candidates[ci];
    var key  = normName(name);

    // 1. Mapping manuel exact (variantes connues)
    if (NAME_MAP[key]) {
      var found = mapStats.find(function(d) { return d.wilaya === NAME_MAP[key]; });
      if (found) return found;
    }

    // 2. Comparaison normalisée exacte
    var exact = mapStats.find(function(d) { return normName(d.wilaya) === key; });
    if (exact) return exact;

    // 3. Fuzzy : GeoJSON name contient le nom CSV ou inversement
    var fuzzy = mapStats.find(function(d) {
      var dk = normName(d.wilaya);
      return key.indexOf(dk) !== -1 || dk.indexOf(key) !== -1;
    });
    if (fuzzy) return fuzzy;

    // 4. Mots-clés : tous les mots du nom CSV présents dans le nom GeoJSON
    var wordMatch = mapStats.find(function(d) {
      var words = normName(d.wilaya).split(' ').filter(function(w) { return w.length > 2; });
      return words.length > 0 && words.every(function(w) { return key.indexOf(w) !== -1; });
    });
    if (wordMatch) return wordMatch;
  }
  return null;
}

function wilayaStyle(stats, selected) {
  if (!stats) return { fillColor: '#1a1a2e', weight: 1, color: '#2a2a45', fillOpacity: 0.6 };
  return {
    fillColor:   btsColor(stats.availability_rate),
    weight:      selected ? 2.5 : 1,
    color:       selected ? '#ffffff' : 'rgba(255,255,255,0.25)',
    fillOpacity: selected ? 0.92 : 0.72,
  };
}

// ── KPI Cards ────────────────────────────────────────────────────────────────
async function loadKPIs() {
  var kpiRow = document.getElementById('kpi-row');
  kpiRow.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    var d  = await fetchAPI('/home/kpis');
    var dc = d.availability_rate >= 97.5 ? 'green' : 'orange';
    kpiRow.innerHTML =
      '<div class="kpi-card">' +
        '<span class="kpi-icon">&#128225;</span>' +
        '<div class="kpi-label">Nombre de BTS</div>' +
        '<div class="kpi-value">' + fmt(d.number_of_bts) + '</div>' +
        '<div class="kpi-sub">Stations actives</div>' +
      '</div>' +
      '<div class="kpi-card green">' +
        '<span class="kpi-icon">&#128181;</span>' +
        '<div class="kpi-label">Activation Amount</div>' +
        '<div class="kpi-value green">' + fmt(d.activation_amount) + '</div>' +
        '<div class="kpi-sub">Montant total</div>' +
      '</div>' +
      '<div class="kpi-card blue">' +
        '<span class="kpi-icon">&#9889;</span>' +
        '<div class="kpi-label">Transactions Activation</div>' +
        '<div class="kpi-value blue">' + fmt(d.activation_transactions) + '</div>' +
        '<div class="kpi-sub">Activations realisees</div>' +
      '</div>' +
      '<div class="kpi-card orange">' +
        '<span class="kpi-icon">&#128246;</span>' +
        '<div class="kpi-label">Trafic Total (GB)</div>' +
        '<div class="kpi-value orange">' + fmt(d.total_traffic_gb) + '</div>' +
        '<div class="kpi-sub">Donnees consommees</div>' +
      '</div>' +
      '<div class="kpi-card purple">' +
        '<span class="kpi-icon">&#128176;</span>' +
        '<div class="kpi-label">Total Refill Amount</div>' +
        '<div class="kpi-value purple">' + fmt(d.total_refill_amount) + '</div>' +
        '<div class="kpi-sub">Montant total</div>' +
      '</div>' +
      '<div class="kpi-card ' + dc + '">' +
        '<span class="kpi-icon">&#9989;</span>' +
        '<div class="kpi-label">Taux de Disponibilite</div>' +
        '<div class="kpi-value ' + dc + '">' + d.availability_rate.toFixed(1) + ' %</div>' +
        '<div class="kpi-sub">Disponibilite reseau</div>' +
      '</div>';
  } catch(err) {
    kpiRow.innerHTML = '<div class="spinner">Erreur : ' + err.message + '</div>';
  }
}

// ── Activation Bar Chart ──────────────────────────────────────────────────────
async function loadActivationChart() {
  try {
    var data = await fetchAPI('/home/activation-monthly');
    if (chartActivation) chartActivation.destroy();
    chartActivation = new Chart(document.getElementById('chart-activation'), {
      type: 'bar',
      data: { labels: data.map(function(d) { return d.month; }), datasets: [{
        label: 'Activation Amount', data: data.map(function(d) { return d.value; }),
        backgroundColor: 'rgba(225,49,49,0.7)', borderColor: COLORS.red, borderWidth: 1, borderRadius: 6
      }]},
      options: { responsive: true, plugins: { legend: { display: false } },
        scales: { x: { grid: GRID },
          y: { grid: GRID, ticks: { callback: function(v) { return Number(v).toLocaleString('fr-DZ'); } } } } }
    });
  } catch(err) { console.error('Activation chart error:', err); }
}

// ── Traffic Line Chart ────────────────────────────────────────────────────────
async function loadTrafficChart() {
  try {
    var data = await fetchAPI('/home/traffic-monthly');
    if (chartTraffic) chartTraffic.destroy();
    chartTraffic = new Chart(document.getElementById('chart-traffic'), {
      type: 'line',
      data: { labels: data.map(function(d) { return d.month; }), datasets: [{
        label: 'Total Traffic GB', data: data.map(function(d) { return d.value; }),
        borderColor: COLORS.orange, backgroundColor: 'rgba(243,156,18,0.12)',
        fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: COLORS.orange
      }]},
      options: { responsive: true, plugins: { legend: { display: false } },
        scales: { x: { grid: GRID },
          y: { grid: GRID, ticks: { callback: function(v) { return Number(v).toLocaleString('fr-DZ') + ' GB'; } } } } }
    });
  } catch(err) { console.error('Traffic chart error:', err); }
}

// ── Carte Leaflet ─────────────────────────────────────────────────────────────
async function loadMap() {
  var el = document.getElementById('map-algeria');
  if (!el || typeof L === 'undefined') return;

  try {
    var results = await Promise.all([
      fetch('/api/home/map-data').then(function(r) { return r.json(); }),
      fetch('/api/home/wilayas-geo').then(function(r) { return r.json(); }),
    ]);
    mapStats = results[0];
    var geo  = results[1];

    if (geo.error) throw new Error(geo.error);

    // Init map une seule fois
    if (!leafletMap) {
      leafletMap = L.map('map-algeria', {
        zoomControl: true,
        attributionControl: false,
        minZoom: 4,
        maxZoom: 12,
      });
    }

    // Couche GeoJSON
    if (geoLayer) { leafletMap.removeLayer(geoLayer); }

    geoLayer = L.geoJSON(geo, {
      style: function(feature) {
        return wilayaStyle(getStats(feature.properties), false);
      },
      onEachFeature: function(feature, layer) {
        var stats = getStats(feature.properties);
        var name  = stats ? stats.wilaya
          : (feature.properties.shapeName || feature.properties.NAME_1 || '');

        var html = stats
          ? '<strong style="color:#fff">' + name + '</strong><br>' +
            'BTS : <strong>' + fmt(stats.number_of_bts) + '</strong><br>' +
            'Disponibilite : <strong style="color:' + btsColor(stats.availability_rate) + '">' +
              stats.availability_rate.toFixed(1) + ' %</strong><br>' +
            'Trafic : ' + fmt(stats.total_traffic_gb) + ' GB'
          : '<strong style="color:#aaa">' + name + '</strong><br><em style="color:#666">Donnees non disponibles</em>';

        layer.bindTooltip(html, { className: 'dz-tooltip', sticky: true, opacity: 1 });

        layer.on('mouseover', function() {
          layer.setStyle({ weight: 2.5, color: '#fff', fillOpacity: 0.9 });
        });
        layer.on('mouseout', function() {
          geoLayer.resetStyle(layer);
        });
      }
    }).addTo(leafletMap);

    leafletMap.fitBounds(geoLayer.getBounds());

    // Debug console: wilayas GeoJSON sans correspondance CSV
    var unmatched = [];
    geoLayer.eachLayer(function(layer) {
      if (!layer.feature) return;
      var st = getStats(layer.feature.properties);
      if (!st) {
        var p = layer.feature.properties;
        unmatched.push(p.shapeName || p.NAME_1 || p.name || '?');
      }
    });
    if (unmatched.length) {
      console.warn('[MAP] Wilayas GeoJSON sans donnees CSV:', unmatched);
    } else {
      console.log('[MAP] Toutes les wilayas ont des donnees CSV ✓');
    }

    // Zoom si une wilaya est deja selectionnee
    var cur = typeof getWilaya === 'function' ? getWilaya() : 'all';
    if (cur && cur !== 'all') zoomToWilaya(cur);

  } catch(err) {
    console.error('Map error:', err);
    el.innerHTML = '<div style="color:#888;padding:20px;text-align:center;line-height:500px;">' +
      'Carte non disponible : ' + err.message + '</div>';
  }
}

// ── Zoom vers une wilaya ──────────────────────────────────────────────────────
function zoomToWilaya(wilayaName) {
  if (!leafletMap || !geoLayer) return;

  if (!wilayaName || wilayaName === 'all') {
    leafletMap.fitBounds(geoLayer.getBounds());
    geoLayer.eachLayer(function(l) { geoLayer.resetStyle(l); });
    return;
  }

  geoLayer.eachLayer(function(layer) {
    if (!layer.feature) return;
    var stats    = getStats(layer.feature.properties);
    var name     = stats ? stats.wilaya
      : (layer.feature.properties.shapeName || layer.feature.properties.NAME_1 || '');
    var selected = normName(name) === normName(wilayaName);

    layer.setStyle(wilayaStyle(stats || null, selected));

    if (selected) {
      leafletMap.fitBounds(layer.getBounds(), { padding: [50, 50], maxZoom: 9 });
      layer.openTooltip();
    }
  });
}

// ── Load all (KPIs + charts) ──────────────────────────────────────────────────
async function loadAll() {
  await Promise.all([loadKPIs(), loadActivationChart(), loadTrafficChart()]);
}

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  loadAll();
  loadMap();
  window.addEventListener('wilaya-changed', function(e) {
    loadAll();
    zoomToWilaya(e.detail);
  });
});
