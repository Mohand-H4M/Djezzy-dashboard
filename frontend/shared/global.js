/* 
   global.js  –  Utilitaires partagés par toutes les pages

   Ce fichier est chargé sur chaque page AVANT le JS spécifique.
   Il fournit :
     - checkAuth()          : redirige vers /login si pas de token
     - fetchAPI()           : appel HTTP vers le backend (avec token JWT)
     - logout()             : supprime le token et redirige vers /login
     - getWilaya/setWilaya  : lecture/écriture du filtre wilaya
     - applyChartDefaults() : thème visuel commun pour Chart.js
     - COLORS / GRID        : palette de couleurs réutilisable
     - initWilayaSelector() : remplit le menu déroulant de wilayas
     - markActiveNavItem()  : met en surbrillance le lien actif dans le menu
 */

const API_BASE = '/api';

// Clés localStorage 
const TOKEN_KEY   = 'djezzy_token';    // JWT retourné au login
const USER_KEY    = 'djezzy_username'; // nom d'utilisateur affiché
const WILAYA_KEY  = 'djezzy_wilaya';   // filtre wilaya mémorisé

// Authentification

// Vérifie qu'un token existe dans localStorage.
// Si absent, redirige immédiatement vers la page de connexion.
// Appelé au démarrage de chaque page du dashboard.
function checkAuth() {
  if (!localStorage.getItem(TOKEN_KEY)) {
    window.location.replace('/login');
  }
}

// Retourne le token JWT stocké (null si pas connecté)
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

// Déconnecte l'utilisateur :
// - Supprime le token et le nom d'utilisateur du localStorage
// - Redirige vers la page de connexion
function logout() {
  // Appel optionnel au backend pour logger la déconnexion
  fetch('/api/auth/logout', {
    method:  'POST',
    headers: { 'Authorization': 'Bearer ' + getToken() }
  }).catch(() => {}); // ignore les erreurs réseau

  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(WILAYA_KEY);
  window.location.replace('/login');
}

// Gestion du filtre wilaya 

function getWilaya() {
  return localStorage.getItem(WILAYA_KEY) || 'all';
}

// Sauvegarde la nouvelle wilaya et notifie toutes les fonctions de la page
function setWilaya(value) {
  localStorage.setItem(WILAYA_KEY, value);
  window.dispatchEvent(new CustomEvent('wilaya-changed', { detail: value }));
}

// Fonction principale d'appel API
// Envoie une requête GET au backend avec :
//   - Le paramètre ?wilaya= pour filtrer les données
//   - Le header Authorization: Bearer <token> pour l'authentification
// Si le serveur retourne 401, l'utilisateur est redirigé vers /login.
async function fetchAPI(endpoint, wilaya) {
  const w     = wilaya || getWilaya();
  const url   = API_BASE + endpoint + '?wilaya=' + encodeURIComponent(w);
  const token = getToken();

  const res = await fetch(url, {
    headers: {
      'Authorization': token ? 'Bearer ' + token : ''
    }
  });

  // Token expiré ou invalide -> retour à la page de connexion
  if (res.status === 401) {
    logout();
    return;
  }

  if (!res.ok) throw new Error('API error ' + res.status + ' - ' + url);
  return res.json();
}

// Thème visuel Chart.js
function applyChartDefaults() {
  Chart.defaults.color = '#7a7a9a';
  Chart.defaults.font.family = "'Segoe UI', Arial, sans-serif";
  Chart.defaults.font.size  = 11;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.padding = 14;
}

var COLORS = {
  red: '#E13131',
  green: '#2ecc71',
  blue: '#3498db',
  orange: '#f39c12',
  purple: '#9b59b6',
  muted:  '#7a7a9a',
  redBg:  'rgba(225,49,49,0.15)',
};

var GRID = { color: 'rgba(255,255,255,0.05)', drawBorder: false };

// Navigation : lien actif dans le menu latéral
function markActiveNavItem() {
  var pg = window.location.pathname;
  document.querySelectorAll('.nav-item').forEach(function(el) {
    el.classList.toggle('active', pg.includes(el.dataset.page));
  });
}

// Bouton de déconnexion dans la topbar 
// Insère le nom de l'utilisateur connecté et un bouton "Déconnexion" dans la topbar.
function initUserBar() {
  const topbarRight = document.querySelector('.topbar-right');
  if (!topbarRight) return;

  const username = localStorage.getItem(USER_KEY) || '';

  // Crée l'élément HTML du bouton de déconnexion
  const userBar = document.createElement('div');
  userBar.className = 'user-bar';
  userBar.innerHTML =
    '<span class="user-name">' + username + '</span>' +
    '<button class="btn-logout" onclick="logout()">Déconnexion</button>';

  topbarRight.appendChild(userBar);
}

// Sélecteur de wilaya 
async function initWilayaSelector() {
  var sel = document.getElementById('wilaya-select');
  if (!sel) return;

  try {
    const token   = getToken();
    const wilayas = await fetch(API_BASE + '/home/wilayas', {
      headers: { 'Authorization': token ? 'Bearer ' + token : '' }
    }).then(function(r) { return r.json(); });

    var allOpt   = document.createElement('option');
    allOpt.value = 'all';
    allOpt.text  = 'Toutes les wilayas';
    sel.appendChild(allOpt);

    wilayas.forEach(function(w) {
      var opt = document.createElement('option');
      opt.value = w.name;
      opt.text = w.name;
      sel.appendChild(opt);
    });

    sel.value = getWilaya();
    sel.addEventListener('change', function() { setWilaya(sel.value); });
  } catch (e) {
    console.warn('[global.js] Impossible de charger les wilayas :', e.message);
  }

  window.addEventListener('wilaya-changed', function(e) { sel.value = e.detail; });
}

//Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', async function() {
  checkAuth();            // redirige vers /login si pas de token
  applyChartDefaults();   // thème Chart.js
  markActiveNavItem();    // lien actif dans le menu
  initUserBar();          // nom utilisateur + bouton déconnexion
  await initWilayaSelector(); // remplit le menu de wilayas
});
