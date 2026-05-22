/*
   home.js  –  Page HOME (Vue d'ensemble réseau)
  
   Ce fichier gère :
     - Les 6 cartes KPI (BTS, activations, trafic, dispo réseau...)
     - Le graphique barres : Montant d'Activation par Mois
     - Le graphique ligne : Trafic Total GB - Evolution
     - La carte Leaflet : polygones des 58 wilayas colorés selon le taux de disponibilité réseau

   Dépendances :
     - global.js : fetchAPI, COLORS, GRID, getWilaya
     - Leaflet.js : librairie de carte interactive
     - Chart.js : librairie de graphiques
*/

// Références aux graphiques Chart.js — on les stocke pour pouvoir les
// détruire avant de les recréer (évite les doublons visuels)
var chartActivation = null;
var chartTraffic    = null;

// Références à la carte Leaflet et à sa couche GeoJSON
var leafletMap = null; // objet carte Leaflet (initialisé une seule fois)
var geoLayer   = null; // couche des polygones de wilayas (remplacée à chaque reload)

// Données réseau par wilaya reçues du backend, utilisées pour colorier la carte
var mapStats = [];

// Formatage des nombres
// Formate un nombre avec séparateurs (format français)
// Ex : 1234567 -> "1 234 567"
function fmt(n) {
  return Number(n || 0).toLocaleString('fr-DZ');
}

// Normalisation des noms de wilayas 
// Convertit un nom de wilaya en version normalisée pour la comparaison :
// - minuscules, sans accents, sans tirets, sans apostrophes, espaces simples
// Ex : "Tizi-Ouzou" -> "tizi ouzou"
//      "Béjaïa" -> "bejaia"
// Nécessaire car le GeoJSON et le CSV utilisent parfois des orthographes différentes
function normName(s) {
  return (s || '').toLowerCase().trim()
    .replace(/[éèê]/g, 'e').replace(/[àâä]/g, 'a').replace(/[îï]/g, 'i')
    .replace(/[ôö]/g, 'o').replace(/[ùûü]/g, 'u')
    .replace(/[’‘ʼ′'`]/g, '') // apostrophes unicode
    .replace(/[-_\.]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// Correspondance GeoJSON <-> CSV
// Table de correspondance manuelle : nom normalisé GeoJSON -> nom exact dans le CSV
// Nécessaire car certains noms diffèrent entre les deux sources :
//   GeoJSON geoBoundaries utilise "shapeName"
//   GeoJSON GADM utilise "NAME_1"
//   Certains noms sont en anglais dans le GeoJSON (ex: "Algiers" au lieu de "Alger")
var NAME_MAP = {
  'algiers':             'Alger',
  'alger':               'Alger',
  'tamanghasset':        'Tamanrasset',
  'tamanrasset':         'Tamanrasset',
  'tizi ouzou':          'Tizi Ouzou',
  'tizi-ouzou':          'Tizi Ouzou',
  'tizi ouzu':           'Tizi Ouzou',
  'el bayadh':           'El Bayadh',
  'el-bayadh':           'El Bayadh',
  'elbayadh':            'El Bayadh',
  'sidi bel abbes':      'Sidi Bel Abbes',
  'sidi-bel-abbes':      'Sidi Bel Abbes',
  'ain temouchent':      'Ain Temouchent',
  'ain-temouchent':      'Ain Temouchent',
  'ain defla':           'Ain Defla',
  'ain-defla':           'Ain Defla',
  'bordj bou arreridj':  'Bordj Bou Arreridj',
  'bordj-bou-arreridj':  'Bordj Bou Arreridj',
  'el tarf':             'El Tarf',
  'el-tarf':             'El Tarf',
  'souk ahras':          'Souk Ahras',
  'souk-ahras':          'Souk Ahras',
  'oum el bouaghi':      'Oum El Bouaghi',
  'oum-el-bouaghi':      'Oum El Bouaghi',
  'el oued':             'El Oued',
  'el-oued':             'El Oued',
  'msila':               'MSila',
  'bejaia':              'Bejaia',
  'bouira':              'Bouira',
  'naama':               'Naama',
  'ouled djellal':       'Ouled Djellal',
  'beni abbes':          'Beni Abbes',
  'el meniaa':           'El Meniaa',
  'el menea':            'El Meniaa',
  'el ménéa':            'El Meniaa',
  'in guezzam':          'In Guezzam',
  'bordj badji mokhtar': 'Bordj Badji Mokhtar',
  'el mghair':           'El Meghaier',
  'el mghir':            'El Meghaier',
  'el mghaier':          'El Meghaier',
  'el meghaier':         'El Meghaier',
};

//Couleur selon le taux de disponibilité réseau 
// >= 98% : vert  (bonne qualité)
// >= 96% : orange (qualité acceptable)
//  < 96% : rouge  (mauvaise qualité)
// Utilisé pour colorier les polygones de la carte
function btsColor(rate) {
  if (rate >= 98) return '#2ecc71';
  if (rate >= 96) return '#f39c12';
  return '#E13131';
}

//Recherche des stats d'une wilaya depuis les propriétés GeoJSON
// Le GeoJSON contient les polygones mais pas les stats réseau.
// Cette fonction fait le lien entre un polygone GeoJSON et les données CSV.
// Elle essaie 4 stratégies dans l'ordre, de la plus précise à la plus souple :
//   1. Mapping manuel (NAME_MAP) pour les noms connus différents
//   2. Comparaison normalisée exacte
//   3. Fuzzy : l'un contient l'autre
//   4. Mots-clés : tous les mots du nom CSV sont dans le nom GeoJSON
function getStats(props) {
  // Différents GeoJSON utilisent différents champs pour le nom de wilaya
  var candidates = [
    props.shapeName, props.NAME_1, props.name,
    props.ADM1_NAME, props.adm1name, props.NAME_FR, props.NAME_AR
  ].filter(Boolean); // supprime les valeurs undefined/null

  for (var ci = 0; ci < candidates.length; ci++) {
    var name = candidates[ci];
    var key  = normName(name);

    // Stratégie 1 : mapping manuel pour les variantes connues
    if (NAME_MAP[key]) {
      var found = mapStats.find(function(d) { return d.wilaya === NAME_MAP[key]; });
      if (found) return found;
    }

    // Stratégie 2 : correspondance normalisée exacte
    var exact = mapStats.find(function(d) { return normName(d.wilaya) === key; });
    if (exact) return exact;

    // Stratégie 3 : un nom contient l'autre (fuzzy)
    var fuzzy = mapStats.find(function(d) {
      var dk = normName(d.wilaya);
      return key.indexOf(dk) !== -1 || dk.indexOf(key) !== -1;
    });
    if (fuzzy) return fuzzy;

    // Stratégie 4 : tous les mots significatifs (>2 lettres) du CSV sont dans le GeoJSON
    var wordMatch = mapStats.find(function(d) {
      var words = normName(d.wilaya).split(' ').filter(function(w) { return w.length > 2; });
      return words.length > 0 && words.every(function(w) { return key.indexOf(w) !== -1; });
    });
    if (wordMatch) return wordMatch;
  }

  return null; // aucune correspondance trouvée
}

// Style visuel d'un polygone de wilaya
// Retourne un objet de style Leaflet selon les stats et si la wilaya est sélectionnée.
// Si stats est null (pas de données), le polygone est gris foncé.
// La wilaya sélectionnée a une bordure blanche plus épaisse.
function wilayaStyle(stats, selected) {
  if (!stats) return { fillColor: '#1a1a2e', weight: 1, color: '#2a2a45', fillOpacity: 0.6 };
  return {
    fillColor:   btsColor(stats.availability_rate),
    weight:      selected ? 2.5 : 1,
    color:       selected ? '#ffffff' : 'rgba(255,255,255,0.25)',
    fillOpacity: selected ? 0.92 : 0.72,
  };
}

// KPI Cards
// Charge les 6 indicateurs clés depuis le backend et les injecte dans le HTML.
// La couleur du taux de disponibilité change selon la valeur (vert/orange).
async function loadKPIs() {
  var kpiRow = document.getElementById('kpi-row');
  kpiRow.innerHTML = '<div class="spinner">Chargement...</div>';
  try {
    var d  = await fetchAPI('/home/kpis');
    // Couleur dynamique : vert si dispo >= 97.5%, orange sinon
    var dc = d.availability_rate >= 97.5 ? 'green' : 'orange';
    kpiRow.innerHTML =
      '<div class="kpi-card">' +
        '<div class="kpi-label">Nombre de BTS</div>' +
        '<div class="kpi-value">' + fmt(d.number_of_bts) + '</div>' +
        '<div class="kpi-sub">Stations actives</div>' +
      '</div>' +
      '<div class="kpi-card green">' +
        '<div class="kpi-label">Activation Amount</div>' +
        '<div class="kpi-value green">' + fmt(d.activation_amount) + '</div>' +
        '<div class="kpi-sub">Montant total</div>' +
      '</div>' +
      '<div class="kpi-card blue">' +
        '<div class="kpi-label">Transactions Activation</div>' +
        '<div class="kpi-value blue">' + fmt(d.activation_transactions) + '</div>' +
        '<div class="kpi-sub">Activations realisees</div>' +
      '</div>' +
      '<div class="kpi-card orange">' +
        '<div class="kpi-label">Trafic Total (GB)</div>' +
        '<div class="kpi-value orange">' + fmt(d.total_traffic_gb) + '</div>' +
        '<div class="kpi-sub">Donnees consommees</div>' +
      '</div>' +
      '<div class="kpi-card purple">' +
        '<div class="kpi-label">Total Refill Amount</div>' +
        '<div class="kpi-value purple">' + fmt(d.total_refill_amount) + '</div>' +
        '<div class="kpi-sub">Montant total</div>' +
      '</div>' +
      '<div class="kpi-card ' + dc + '">' +
        '<div class="kpi-label">Taux de Disponibilite</div>' +
        '<div class="kpi-value ' + dc + '">' + d.availability_rate.toFixed(1) + ' %</div>' +
        '<div class="kpi-sub">Disponibilite reseau</div>' +
      '</div>';
  } catch(err) {
    kpiRow.innerHTML = '<div class="spinner">Erreur : ' + err.message + '</div>';
  }
}

//Graphique barres : Montant d'Activation par Mois
// Reçoit 12 points (Jan-Dec) et crée un graphique en barres rouges.
// Si le graphique existait déjà, il est détruit avant d'en créer un nouveau
// pour éviter que Chart.js superpose deux graphiques sur le même <canvas>.
async function loadActivationChart() {
  try {
    var data = await fetchAPI('/home/activation-monthly');
    if (chartActivation) chartActivation.destroy(); // détruit l'ancien si existant
    chartActivation = new Chart(document.getElementById('chart-activation'), {
      type: 'bar',
      data: {
        labels: data.map(function(d) { return d.month; }),
        datasets: [{
          label: 'Activation Amount',
          data:  data.map(function(d) { return d.value; }),
          backgroundColor: 'rgba(225,49,49,0.7)',
          borderColor: COLORS.red,
          borderWidth: 1,
          borderRadius: 6,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: {
            grid: GRID,
            // Formate les valeurs de l'axe Y avec séparateurs de milliers
            ticks: { callback: function(v) { return Number(v).toLocaleString('fr-DZ'); } }
          }
        }
      }
    });
  } catch(err) { console.error('Activation chart error:', err); }
}

// Graphique ligne : Trafic Total GB - Evolution
// Affiche l'évolution du trafic au fil du temps sous forme de courbe orange.
// tension: 0.4 arrondit légèrement les angles de la courbe.
// fill: true colorie la zone sous la courbe.
async function loadTrafficChart() {
  try {
    var data = await fetchAPI('/home/traffic-monthly');
    if (chartTraffic) chartTraffic.destroy();
    chartTraffic = new Chart(document.getElementById('chart-traffic'), {
      type: 'line',
      data: {
        labels: data.map(function(d) { return d.month; }),
        datasets: [{
          label: 'Total Traffic GB',
          data: data.map(function(d) { return d.value; }),
          borderColor:     COLORS.orange,
          backgroundColor: 'rgba(243,156,18,0.12)', // zone sous la courbe
          fill: true,
          tension: 0.4,   // courbe lissée
          pointRadius: 4,
          pointBackgroundColor: COLORS.orange,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: GRID },
          y: {
            grid: GRID,
            ticks: { callback: function(v) { return Number(v).toLocaleString('fr-DZ') + ' GB'; } }
          }
        }
      }
    });
  } catch(err) { console.error('Traffic chart error:', err); }
}

//Carte Leaflet : Performance Réseau par Wilaya 
// Initialise et affiche la carte interactive de l'Algérie.
// Deux requêtes sont lancées en parallèle (Promise.all) pour aller plus vite :
//   1. /api/home/map-data   : stats réseau par wilaya (taux dispo, BTS, trafic)
//   2. /api/home/wilayas-geo: GeoJSON des polygones des 58 wilayas
// Ensuite, pour chaque polygone GeoJSON, on cherche les stats correspondantes
// avec getStats() et on colorie le polygone selon le taux de disponibilité.
async function loadMap() {
  var el = document.getElementById('map-algeria');
  if (!el || typeof L === 'undefined') return; // Leaflet pas encore chargé

  try {
    // Inclut le token JWT dans les en-têtes pour passer le middleware d'auth
    var mapHeaders = { 'Authorization': 'Bearer ' + (getToken() || '') };

    // Chargement parallèle des données et du GeoJSON
    var results = await Promise.all([
      fetch('/api/home/map-data', { headers: mapHeaders }).then(function(r) { return r.json(); }),
      fetch('/api/home/wilayas-geo', { headers: mapHeaders }).then(function(r) { return r.json(); }),
    ]);
    mapStats = results[0]; // stocké globalement pour zoomToWilaya()
    var geo  = results[1];

    if (geo.error) throw new Error(geo.error);

    // Création de la carte Leaflet une seule fois (pas de recréation au reload)
    if (!leafletMap) {
      leafletMap = L.map('map-algeria', {
        zoomControl:       true,
        attributionControl: false,
        minZoom: 4,
        maxZoom: 12,
      });
    }

    // Supprime l'ancienne couche de polygones avant d'en créer une nouvelle
    if (geoLayer) { leafletMap.removeLayer(geoLayer); }

    // Crée la couche GeoJSON : un polygone par wilaya
    geoLayer = L.geoJSON(geo, {

      // Style initial de chaque polygone
      style: function(feature) {
        return wilayaStyle(getStats(feature.properties), false);
      },

      // Interactions sur chaque polygone (tooltip + survol)
      onEachFeature: function(feature, layer) {
        var stats = getStats(feature.properties);
        var name  = stats ? stats.wilaya
          : (feature.properties.shapeName || feature.properties.NAME_1 || '');

        // Contenu du tooltip au survol
        var html = stats
          ? '<strong style="color:#fff">' + name + '</strong><br>' +
            'BTS : <strong>' + fmt(stats.number_of_bts) + '</strong><br>' +
            'Disponibilite : <strong style="color:' + btsColor(stats.availability_rate) + '">' +
              stats.availability_rate.toFixed(1) + ' %</strong><br>' +
            'Trafic : ' + fmt(stats.total_traffic_gb) + ' GB'
          : '<strong style="color:#aaa">' + name + '</strong><br>' +
            '<em style="color:#666">Donnees non disponibles</em>';

        layer.bindTooltip(html, { className: 'dz-tooltip', sticky: true, opacity: 1 });

        // Survol : met en valeur le polygone
        layer.on('mouseover', function() {
          layer.setStyle({ weight: 2.5, color: '#fff', fillOpacity: 0.9 });
        });
        // Fin de survol : remet le style original
        layer.on('mouseout', function() {
          geoLayer.resetStyle(layer);
        });
      }

    }).addTo(leafletMap);

    // Centre la carte pour afficher toute l'Algérie
    leafletMap.fitBounds(geoLayer.getBounds());

    // Avertissement console si des wilayas GeoJSON n'ont pas de données CSV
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

    // Si une wilaya est déjà sélectionnée dans le filtre, zoome dessus
    var cur = typeof getWilaya === 'function' ? getWilaya() : 'all';
    if (cur && cur !== 'all') zoomToWilaya(cur);

  } catch(err) {
    console.error('Map error:', err);
    // Affiche un message d'erreur à la place de la carte
    el.innerHTML = '<div style="color:#888;padding:20px;text-align:center;line-height:500px;">' +
      'Carte non disponible : ' + err.message + '</div>';
  }
}

// Zoom vers une wilaya sélectionnée
// Quand l'utilisateur choisit une wilaya dans le filtre, cette fonction :
//   - Met en surbrillance le polygone de la wilaya choisie (bordure blanche épaisse)
//   - Zoome la carte sur ce polygone
//   - Si 'all', revient à la vue d'ensemble de l'Algérie
function zoomToWilaya(wilayaName) {
  if (!leafletMap || !geoLayer) return;

  // Vue d'ensemble si "Toutes les wilayas"
  if (!wilayaName || wilayaName === 'all') {
    leafletMap.fitBounds(geoLayer.getBounds());
    geoLayer.eachLayer(function(l) { geoLayer.resetStyle(l); }); // remet tous les styles normaux
    return;
  }

  geoLayer.eachLayer(function(layer) {
    if (!layer.feature) return;
    var stats = getStats(layer.feature.properties);
    var name = stats ? stats.wilaya
      : (layer.feature.properties.shapeName || layer.feature.properties.NAME_1 || '');

    // Vérifie si ce polygone est la wilaya sélectionnée (comparaison normalisée)
    var selected = normName(name) === normName(wilayaName);

    // Applique le style (sélectionné ou non)
    layer.setStyle(wilayaStyle(stats || null, selected));

    if (selected) {
      // Zoome sur la wilaya avec un peu de marge
      leafletMap.fitBounds(layer.getBounds(), { padding: [50, 50], maxZoom: 9 });
      layer.openTooltip(); // affiche le tooltip automatiquement
    }
  });
}

// Chargement simultané de tous les éléments
// Lance les KPIs et les deux graphiques en parallèle pour aller plus vite.
// La carte est chargée séparément (loadMap) car elle ne dépend pas du filtre wilaya.
async function loadAll() {
  await Promise.all([loadKPIs(), loadActivationChart(), loadTrafficChart()]);
}

//Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', function() {
  loadAll();  // charge KPIs et graphiques
  loadMap();  // charge la carte (appel indépendant, pas dans loadAll)

  // Quand l'utilisateur change de wilaya dans le sélecteur :
  // - Recharge les KPIs et graphiques avec le nouveau filtre
  // - Zoome la carte sur la wilaya choisie
  window.addEventListener('wilaya-changed', function(e) {
    loadAll();
    zoomToWilaya(e.detail); // e.detail contient le nom de la wilaya
  });
});
