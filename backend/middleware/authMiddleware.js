/* 
   middleware/authMiddleware.js  –  Vérification du JWT

   Ce middleware est exécuté AVANT chaque route API protégée.
   Il vérifie que la requête contient un token JWT valide.

   Le token peut être envoyé de deux façons :
     1. Header HTTP : Authorization: Bearer <token>
     2. Query string : ?token=<token>  (utile pour debug)

   Si le token est absent ou invalide → 401 Unauthorized
   Si le token est valide → la requête continue vers la route
*/

const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next) {
  // Extrait le token depuis le header Authorization ou la query string
  const authHeader = req.headers['authorization'];
  const token = (authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7) // enlève le préfixe "Bearer "
    : null) || req.query.token;   // fallback sur ?token=...

  // Aucun token fourni
  if (!token) {
    return res.status(401).json({ error: 'Non authentifié — token manquant' });
  }

  // Vérifie et décode le token avec la clé secrète
  const secret = process.env.JWT_SECRET || 'djezzy-dashboard-secret-change-me';
  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded; // ajoute les infos de l'utilisateur à la requête
    next(); // continue vers la route API
  } catch (err) {
    // Token expiré ou falsifié
    return res.status(401).json({ error: 'Token invalide ou expiré — veuillez vous reconnecter' });
  }
}

module.exports = authMiddleware;
