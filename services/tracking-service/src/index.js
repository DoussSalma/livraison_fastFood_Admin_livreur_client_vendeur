const express = require('express');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const { createClient } = require('redis');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET || 'delivio_secret';

let redis;
(async () => {
  try {
    redis = createClient({ url: process.env.REDIS_URL || 'redis://redis:6379' });
    await redis.connect();
    console.log('Redis connected');
  } catch (e) { console.error('Redis error:', e.message); }
})();

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'tracking-service' }));

const auth = (roles = []) => (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token manquant' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Accès refusé' });
    next();
  } catch { res.status(401).json({ error: 'Token invalide' }); }
};

// POST enregistrer position GPS (LIVREUR)
app.post('/tracking/:livraisonId/position', auth(['LIVREUR']), async (req, res) => {
  const { latitude, longitude, vitesse } = req.body;
  if (!latitude || !longitude) return res.status(400).json({ error: 'Coordonnées requises' });

  try {
    // Persist to DB
    await pool.query(
      'INSERT INTO tracking_gps (livraison_id, latitude, longitude, vitesse) VALUES ($1,$2,$3,$4)',
      [req.params.livraisonId, latitude, longitude, vitesse || null]
    );

    // Cache dernière position dans Redis
    if (redis) {
      await redis.setEx(
        `tracking:${req.params.livraisonId}:last`,
        300, // 5 min TTL
        JSON.stringify({ latitude, longitude, vitesse, timestamp: new Date().toISOString(), livreurId: req.user.id, livreurNom: req.user.nom })
      );
    }
    res.json({ message: 'Position enregistrée', latitude, longitude });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET dernière position (CLIENT, ADMIN)
app.get('/tracking/:livraisonId/position', auth(), async (req, res) => {
  try {
    // Try Redis first
    if (redis) {
      const cached = await redis.get(`tracking:${req.params.livraisonId}:last`);
      if (cached) return res.json({ source: 'cache', ...JSON.parse(cached) });
    }

    // Fallback to DB
    const result = await pool.query(
      `SELECT latitude, longitude, vitesse, timestamp FROM tracking_gps
       WHERE livraison_id=$1 ORDER BY timestamp DESC LIMIT 1`,
      [req.params.livraisonId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Aucune position disponible' });
    res.json({ source: 'db', ...result.rows[0] });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET historique positions
app.get('/tracking/:livraisonId/historique', auth(['ADMIN', 'LIVREUR']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT latitude, longitude, vitesse, timestamp FROM tracking_gps
       WHERE livraison_id=$1 ORDER BY timestamp ASC`,
      [req.params.livraisonId]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET stats tracking (ADMIN)
app.get('/tracking/stats', auth(['ADMIN']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT livraison_id, COUNT(*) as nb_points, MIN(timestamp) as debut, MAX(timestamp) as fin
       FROM tracking_gps GROUP BY livraison_id ORDER BY fin DESC LIMIT 20`
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

const PORT = process.env.PORT || 3004;
app.listen(PORT, () => console.log(`📍 Tracking Service running on port ${PORT}`));
