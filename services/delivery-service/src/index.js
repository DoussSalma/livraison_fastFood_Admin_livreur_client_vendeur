const express = require('express');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET || 'delivio_secret';
const NOTIFICATION_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:3005';

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'delivery-service' }));

const auth = (roles = []) => (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token manquant' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Accès refusé' });
    next();
  } catch { res.status(401).json({ error: 'Token invalide' }); }
};

const notify = async (userId, message, type, refId) => {
  try {
    await axios.post(`${NOTIFICATION_URL}/notifications`, { utilisateurId: userId, message, type, referenceId: refId });
  } catch (e) { console.error('Notify error:', e.message); }
};

// GET livraisons disponibles (LIVREUR)
app.get('/livraisons/disponibles', auth(['LIVREUR']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, c.adresse_livraison, c.prix_total, c.distance_km,
              uc.nom as client_nom, uv.nom as vendeur_nom, uv.adresse_vendeur as vendeur_adresse
       FROM livraisons l
       JOIN commandes c ON l.commande_id=c.id
       JOIN utilisateurs uc ON c.client_id=uc.id
       JOIN utilisateurs uv ON c.vendeur_id=uv.id
       WHERE l.livreur_id IS NULL AND l.statut='EN_ATTENTE'
       ORDER BY l.id DESC`
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET mes livraisons (LIVREUR)
app.get('/livraisons/mes-livraisons', auth(['LIVREUR']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, c.adresse_livraison, c.prix_total, c.distance_km,
              uc.nom as client_nom, uv.nom as vendeur_nom
       FROM livraisons l
       JOIN commandes c ON l.commande_id=c.id
       JOIN utilisateurs uc ON c.client_id=uc.id
       JOIN utilisateurs uv ON c.vendeur_id=uv.id
       WHERE l.livreur_id=$1 ORDER BY l.id DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET livraison par commande
app.get('/livraisons/commande/:commandeId', auth(), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, ul.nom as livreur_nom, ul.vehicule, ul.note as livreur_note
       FROM livraisons l
       LEFT JOIN utilisateurs ul ON l.livreur_id=ul.id
       WHERE l.commande_id=$1`,
      [req.params.commandeId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Livraison non trouvée' });
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// POST créer livraison (ADMIN)
app.post('/livraisons', auth(['ADMIN']), async (req, res) => {
  const { commandeId } = req.body;
  try {
    const exist = await pool.query('SELECT id FROM livraisons WHERE commande_id=$1', [commandeId]);
    if (exist.rows.length) return res.status(409).json({ error: 'Livraison déjà créée' });
    const result = await pool.query(
      'INSERT INTO livraisons (commande_id) VALUES ($1) RETURNING *',
      [commandeId]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// POST auto-create livraison (internal)
app.post('/livraisons/auto-create', async (req, res) => {
  const { commandeId } = req.body;
  try {
    const exist = await pool.query('SELECT id FROM livraisons WHERE commande_id=$1', [commandeId]);
    if (exist.rows.length) return res.json(exist.rows[0]);
    const result = await pool.query('INSERT INTO livraisons (commande_id) VALUES ($1) RETURNING *', [commandeId]);
    console.log(`✅ Livraison auto-créée pour commande ${commandeId}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Auto-create error:', err);
    res.status(500).json({ error: 'Erreur' });
  }
});

// POST accepter livraison (LIVREUR)
app.post('/livraisons/:id/accepter', auth(['LIVREUR']), async (req, res) => {
  try {
    const livraison = await pool.query('SELECT * FROM livraisons WHERE id=$1', [req.params.id]);
    if (!livraison.rows.length) return res.status(404).json({ error: 'Livraison non trouvée' });
    if (livraison.rows[0].livreur_id) return res.status(409).json({ error: 'Livraison déjà prise' });

    await pool.query(
      `UPDATE livraisons SET livreur_id=$1, statut='ACCEPTEE', date_debut=NOW() WHERE id=$2`,
      [req.user.id, req.params.id]
    );

    const cmd = livraison.rows[0];
    const commande = await pool.query('SELECT * FROM commandes WHERE id=$1', [cmd.commande_id]);
    if (commande.rows.length) {
      await pool.query("UPDATE commandes SET statut='EN_COURS' WHERE id=$1", [cmd.commande_id]);
      await notify(commande.rows[0].client_id, `🚴 ${req.user.nom} a accepté votre livraison !`, 'LIVRAISON', cmd.commande_id);
    }

    res.json({ message: 'Livraison acceptée avec succès' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// PUT terminer livraison (LIVREUR)
app.put('/livraisons/:id/terminer', auth(['LIVREUR']), async (req, res) => {
  try {
    const livraison = await pool.query('SELECT * FROM livraisons WHERE id=$1 AND livreur_id=$2', [req.params.id, req.user.id]);
    if (!livraison.rows.length) return res.status(403).json({ error: 'Non autorisé' });

    await pool.query(`UPDATE livraisons SET statut='LIVREE', date_fin=NOW() WHERE id=$1`, [req.params.id]);
    const cmd = livraison.rows[0];
    const commande = await pool.query('SELECT * FROM commandes WHERE id=$1', [cmd.commande_id]);
    if (commande.rows.length) {
      await pool.query("UPDATE commandes SET statut='LIVREE' WHERE id=$1", [cmd.commande_id]);
      await notify(commande.rows[0].client_id, '🎉 Votre commande a été livrée ! Bon appétit !', 'LIVRAISON', cmd.commande_id);
    }
    res.json({ message: 'Livraison terminée' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// PUT assigner livreur (ADMIN)
app.put('/livraisons/:id/assigner', auth(['ADMIN']), async (req, res) => {
  const { livreurId } = req.body;
  try {
    await pool.query(
      `UPDATE livraisons SET livreur_id=$1, statut='ACCEPTEE', date_debut=NOW() WHERE id=$2`,
      [livreurId, req.params.id]
    );
    res.json({ message: 'Livreur assigné' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET toutes livraisons (ADMIN)
app.get('/livraisons', auth(['ADMIN']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, c.adresse_livraison, c.prix_total,
              uc.nom as client_nom, uv.nom as vendeur_nom,
              ul.nom as livreur_nom
       FROM livraisons l
       JOIN commandes c ON l.commande_id=c.id
       JOIN utilisateurs uc ON c.client_id=uc.id
       JOIN utilisateurs uv ON c.vendeur_id=uv.id
       LEFT JOIN utilisateurs ul ON l.livreur_id=ul.id
       ORDER BY l.id DESC LIMIT 100`
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

const PORT = process.env.PORT || 3003;
app.listen(PORT, () => console.log(`🚚 Delivery Service running on port ${PORT}`));