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

// ─── Health ──────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'order-service' }));

// ─── Auth Middleware ─────────────────────────────────────────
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
  } catch (e) { console.error('Notification error:', e.message); }
};

// ════════════════════════════════════════════════════════════
// PRODUITS
// ════════════════════════════════════════════════════════════

// GET tous les produits d'un vendeur (public)
app.get('/produits/vendeur/:vendeurId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nom, description, prix, image, categorie, disponible, vendeur_id, date_creation
       FROM produits WHERE vendeur_id=$1 AND disponible=TRUE ORDER BY categorie, nom`,
      [req.params.vendeurId]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET tous les produits (public, avec infos vendeur)
app.get('/produits', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.nom, p.description, p.prix, p.image, p.categorie, p.disponible, p.vendeur_id,
              u.nom as vendeur_nom, u.type_vendeur
       FROM produits p JOIN utilisateurs u ON p.vendeur_id=u.id
       WHERE p.disponible=TRUE ORDER BY p.categorie, p.nom`
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET produit par ID
app.get('/produits/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM produits WHERE id=$1', [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Produit non trouvé' });
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// POST créer produit (VENDEUR)
app.post('/produits', auth(['VENDEUR', 'ADMIN']), async (req, res) => {
  const { nom, description, prix, image, categorie } = req.body;
  if (!nom || !prix) return res.status(400).json({ error: 'Nom et prix requis' });
  try {
    const result = await pool.query(
      `INSERT INTO produits (nom, description, prix, image, categorie, vendeur_id)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [nom, description, prix, image || '📦', categorie || 'Divers', req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// PUT modifier produit (VENDEUR owner)
app.put('/produits/:id', auth(['VENDEUR', 'ADMIN']), async (req, res) => {
  const { nom, description, prix, image, categorie, disponible } = req.body;
  try {
    const check = await pool.query('SELECT vendeur_id FROM produits WHERE id=$1', [req.params.id]);
    if (!check.rows.length) return res.status(404).json({ error: 'Produit non trouvé' });
    if (req.user.role !== 'ADMIN' && check.rows[0].vendeur_id !== req.user.id)
      return res.status(403).json({ error: 'Non autorisé' });

    const result = await pool.query(
      `UPDATE produits SET nom=COALESCE($1,nom), description=COALESCE($2,description),
       prix=COALESCE($3,prix), image=COALESCE($4,image), categorie=COALESCE($5,categorie),
       disponible=COALESCE($6,disponible), date_modification=NOW() WHERE id=$7 RETURNING *`,
      [nom, description, prix, image, categorie, disponible, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// DELETE produit
app.delete('/produits/:id', auth(['VENDEUR', 'ADMIN']), async (req, res) => {
  try {
    const check = await pool.query('SELECT vendeur_id FROM produits WHERE id=$1', [req.params.id]);
    if (!check.rows.length) return res.status(404).json({ error: 'Produit non trouvé' });
    if (req.user.role !== 'ADMIN' && check.rows[0].vendeur_id !== req.user.id)
      return res.status(403).json({ error: 'Non autorisé' });
    await pool.query('UPDATE produits SET disponible=FALSE WHERE id=$1', [req.params.id]);
    res.json({ message: 'Produit désactivé' });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// ════════════════════════════════════════════════════════════
// COMMANDES
// ════════════════════════════════════════════════════════════

// POST créer commande (CLIENT)
app.post('/commandes', auth(['CLIENT']), async (req, res) => {
  const { vendeurId, adresseLivraison, articles, noteClient } = req.body;
  // articles = [{ produitId, quantite }]
  if (!vendeurId || !adresseLivraison || !articles?.length)
    return res.status(400).json({ error: 'Données manquantes' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Vérifier que tous les produits appartiennent au vendeur
    const produitIds = articles.map(a => a.produitId);
    const produits = await client.query(
      `SELECT id, nom, prix, vendeur_id FROM produits WHERE id = ANY($1) AND disponible=TRUE`,
      [produitIds]
    );
    if (produits.rows.length !== produitIds.length)
      throw new Error('Certains produits sont indisponibles');

    for (const p of produits.rows) {
      if (p.vendeur_id !== vendeurId)
        throw new Error(`Le produit ${p.nom} n'appartient pas à ce vendeur`);
    }

    // Calculer prix total
    let prixTotal = 0;
    const articlesDetails = articles.map(a => {
      const produit = produits.rows.find(p => p.id === a.produitId);
      const sous_total = produit.prix * a.quantite;
      prixTotal += sous_total;
      return { ...a, produit };
    });

    // Distance simulée (1-15 km)
    const distance = (Math.random() * 14 + 1).toFixed(2);

    // Créer la commande
    const cmdResult = await client.query(
      `INSERT INTO commandes (client_id, vendeur_id, adresse_livraison, prix_total, distance_km, note_client)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [req.user.id, vendeurId, adresseLivraison, prixTotal, distance, noteClient || null]
    );
    const commande = cmdResult.rows[0];

    // Créer les articles
    for (const a of articlesDetails) {
      await client.query(
        `INSERT INTO articles_commande (commande_id, produit_id, quantite, prix_unitaire, nom_produit)
         VALUES ($1,$2,$3,$4,$5)`,
        [commande.id, a.produitId, a.quantite, a.produit.prix, a.produit.nom]
      );
    }

    await client.query('COMMIT');

    // Notifications
    await notify(req.user.id, `✅ Votre commande #${commande.id.slice(0,8)} a été créée avec succès !`, 'COMMANDE', commande.id);
    await notify(vendeurId, `🛎️ Nouvelle commande reçue ! Total: ${prixTotal.toFixed(2)}€`, 'COMMANDE', commande.id);

    res.status(201).json({ ...commande, articles: articlesDetails.map(a => ({ produitId: a.produitId, nom: a.produit.nom, quantite: a.quantite, prixUnitaire: a.produit.prix })) });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(400).json({ error: err.message || 'Erreur création commande' });
  } finally {
    client.release();
  }
});

// GET commandes du client
app.get('/commandes/mes-commandes', auth(['CLIENT']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, u.nom as vendeur_nom, u.image_vendeur as vendeur_image
       FROM commandes c JOIN utilisateurs u ON c.vendeur_id=u.id
       WHERE c.client_id=$1 ORDER BY c.date_creation DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET commandes du vendeur
app.get('/commandes/vendeur', auth(['VENDEUR']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, u.nom as client_nom FROM commandes c
       JOIN utilisateurs u ON c.client_id=u.id
       WHERE c.vendeur_id=$1 ORDER BY c.date_creation DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET toutes commandes (ADMIN)
app.get('/commandes', auth(['ADMIN']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, uc.nom as client_nom, uv.nom as vendeur_nom
       FROM commandes c
       JOIN utilisateurs uc ON c.client_id=uc.id
       JOIN utilisateurs uv ON c.vendeur_id=uv.id
       ORDER BY c.date_creation DESC LIMIT 100`
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// GET commande détaillée
app.get('/commandes/:id', auth(), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, uc.nom as client_nom, uv.nom as vendeur_nom, uv.adresse_vendeur as vendeur_adresse
       FROM commandes c
       JOIN utilisateurs uc ON c.client_id=uc.id
       JOIN utilisateurs uv ON c.vendeur_id=uv.id
       WHERE c.id=$1`, [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Commande non trouvée' });
    const commande = result.rows[0];

    // Vérification accès
    if (req.user.role === 'CLIENT' && commande.client_id !== req.user.id)
      return res.status(403).json({ error: 'Non autorisé' });
    if (req.user.role === 'VENDEUR' && commande.vendeur_id !== req.user.id)
      return res.status(403).json({ error: 'Non autorisé' });

    const articles = await pool.query(
      `SELECT ac.*, p.image FROM articles_commande ac
       LEFT JOIN produits p ON ac.produit_id=p.id WHERE ac.commande_id=$1`,
      [req.params.id]
    );
    commande.articles = articles.rows;
    res.json(commande);
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// PUT changer statut commande
app.put('/commandes/:id/statut', auth(['VENDEUR', 'ADMIN', 'LIVREUR']), async (req, res) => {
  const { statut } = req.body;
  const validStatuts = ['CONFIRMEE', 'EN_PREPARATION', 'EN_COURS', 'LIVREE', 'ANNULEE'];
  if (!validStatuts.includes(statut)) return res.status(400).json({ error: 'Statut invalide' });

  try {
    const cmd = await pool.query('SELECT * FROM commandes WHERE id=$1', [req.params.id]);
    if (!cmd.rows.length) return res.status(404).json({ error: 'Commande non trouvée' });

    await pool.query('UPDATE commandes SET statut=$1, date_modification=NOW() WHERE id=$2', [statut, req.params.id]);

    const messages = {
      CONFIRMEE: '✅ Votre commande a été confirmée !',
      EN_PREPARATION: '👨‍🍳 Votre commande est en préparation...',
      EN_COURS: '🚴 Votre commande est en cours de livraison !',
      LIVREE: '🎉 Votre commande a été livrée !',
      ANNULEE: '❌ Votre commande a été annulée.'
    };
    await notify(cmd.rows[0].client_id, messages[statut], 'COMMANDE', req.params.id);
    if (statut === 'EN_PREPARATION') {
      try {
        await axios.post(`http://delivery-service:3003/livraisons/auto-create`, { commandeId: req.params.id });
      } catch(e) { console.error('Auto-create error:', e.message); }
    }

    res.json({ message: 'Statut mis à jour', statut });
  } catch (err) { res.status(500).json({ error: 'Erreur serveur' }); }
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => console.log(`📦 Order Service running on port ${PORT}`));
