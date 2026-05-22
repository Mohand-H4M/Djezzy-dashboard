/*
   routes/auth.js  –  Authentification (login / logout)
   ----------------------------------------------------------------
   POST /api/auth/login   -> vérifie identifiants, retourne un JWT
   POST /api/auth/logout  -> côté client seulement (suppression token)

   Les identifiants sont stockés dans les variables d'environnement :
     USER1_NAME / USER1_PASS
     USER2_NAME / USER2_PASS
     USER3_NAME / USER3_PASS
     JWT_SECRET  (clé secrète pour signer les tokens)

   En local : crée un fichier .env à la racine du projet.
   Sur Vercel : ajoute ces variables dans Project Settings > Environment Variables.
*/
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

// Durée de validité du token : 8 heures
// Après ce délai, l'utilisateur devra se reconnecter
const TOKEN_EXPIRY = '8h';

/* 
   Charge les utilisateurs autorisés depuis les variables d'env.
   Format : { username: 'admin', password: 'secret' }
   Les entrées vides (USER non défini) sont ignorées.
 */
function getUsers() {
  const users = [];
  for (let i = 1; i <= 3; i++) {
    const name = process.env['USER' + i + '_NAME'];
    const pass = process.env['USER' + i + '_PASS'];
    if (name && pass) users.push({ username: name, password: pass });
  }
  return users;
}

// ── POST /api/auth/login ──────────────────────────────────────────────────────
// Reçoit { username, password } en JSON.
// Si les identifiants sont valides, retourne un JWT signé.
// Sinon retourne 401 Unauthorized.
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  // Validation basique : les deux champs doivent être présents
  if (!username || !password) {
    return res.status(400).json({ error: 'Identifiants manquants' });
  }

  // Recherche de l'utilisateur dans la liste chargée depuis les env vars
  const users = getUsers();
  const user  = users.find(u => u.username === username && u.password === password);

  if (!user) {
    // Même message pour nom inconnu ou mauvais mot de passe (sécurité)
    return res.status(401).json({ error: 'Nom d\'utilisateur ou mot de passe incorrect' });
  }

  // Génère un JWT contenant le nom d'utilisateur
  // Le token est signé avec JWT_SECRET — sans cette clé il ne peut pas être falsifié
  const secret = process.env.JWT_SECRET || 'djezzy-dashboard-secret-change-me';
  const token  = jwt.sign(
    { username: user.username },  // payload (données stockées dans le token)
    secret,
    { expiresIn: TOKEN_EXPIRY }   // expiration automatique
  );

  res.json({
    token,
    username: user.username,
    message: 'Connexion réussie'
  });
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────────
// Le logout côté serveur n'est pas nécessaire avec JWT stateless.
// La vraie suppression du token se fait côté client (localStorage.removeItem).
// Cette route existe pour être appelée proprement depuis le bouton "Déconnexion".
router.post('/logout', (req, res) => {
  res.json({ message: 'Déconnecté' });
});

module.exports = router;
