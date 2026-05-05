const express = require('express');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET || 'delivio_secret';

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'notification-service' }));

const auth = (roles = []) => (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token manquant' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Accès refusé' });
    next();
  } catch { res.status(401).json({ error: 'Token invalide' }); }
};

// POST créer notification (internal)
app.post('/notifications', async (req, res) => {
  const { utilisateurId, message, type = 'SYSTEME', referenceId } = req.body;
  if (!utilisateurId || !message) return res.status(400).json({ error: 'Données manquantes' });
  try {
    const result = await pool.query(
      'INSERT INTO notifications (utilisateur_id, message, type, reference_id) VALUES ($1,$2,$3,$4) RETURNING *',
      [utilisateurId, message, type, referenceId || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET mes notifications
app.get('/notifications', auth(), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM notifications WHERE utilisateur_id=$1 ORDER BY date_creation DESC LIMIT 50`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET count non lues
app.get('/notifications/unread-count', auth(), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT COUNT(*) FROM notifications WHERE utilisateur_id=$1 AND lu=FALSE',
      [req.user.id]
    );
    res.json({ count: parseInt(result.rows[0].count) });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// PUT marquer comme lue
app.put('/notifications/:id/lu', auth(), async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET lu=TRUE WHERE id=$1 AND utilisateur_id=$2',
      [req.params.id, req.user.id]
    );
    res.json({ message: 'Notification marquée comme lue' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// PUT marquer toutes lues
app.put('/notifications/mark-all-read', auth(), async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET lu=TRUE WHERE utilisateur_id=$1', [req.user.id]);
    res.json({ message: 'Toutes les notifications marquées comme lues' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

const PORT = process.env.PORT || 3005;
app.listen(PORT, () => console.log(`🔔 Notification Service running on port ${PORT}`));
