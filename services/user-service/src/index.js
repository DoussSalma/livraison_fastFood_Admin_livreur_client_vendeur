const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET || 'delivio_secret';

// ─── Health ──────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'user-service' }));

// ─── Auth Middleware ─────────────────────────────────────────
const auth = (roles = []) => (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token manquant' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    if (roles.length && !roles.includes(decoded.role)) {
      return res.status(403).json({ error: 'Accès refusé' });
    }
    next();
  } catch {
    res.status(401).json({ error: 'Token invalide' });
  }
};

// ─── INSCRIPTION ─────────────────────────────────────────────
app.post('/auth/register', async (req, res) => {
  const { nom, email, motDePasse, role = 'CLIENT', vehicule, adresseDefaut, adresseVendeur, typeVendeur, descriptionVendeur } = req.body;
  if (!nom || !email || !motDePasse) return res.status(400).json({ error: 'Champs requis manquants' });

  const validRoles = ['CLIENT', 'LIVREUR', 'VENDEUR'];
  if (!validRoles.includes(role)) return res.status(400).json({ error: 'Rôle invalide' });

  try {
    const exist = await pool.query('SELECT id FROM utilisateurs WHERE email=$1', [email]);
    if (exist.rows.length) return res.status(409).json({ error: 'Email déjà utilisé' });

    const hash = await bcrypt.hash(motDePasse, 10);
    const result = await pool.query(
      `INSERT INTO utilisateurs (nom, email, mot_de_passe, role, vehicule, adresse_defaut, adresse_vendeur, type_vendeur, description_vendeur)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id, nom, email, role, date_inscription`,
      [nom, email, hash, role, vehicule || null, adresseDefaut || null, adresseVendeur || null, typeVendeur || null, descriptionVendeur || null]
    );
    const user = result.rows[0];
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, nom: user.nom }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ user, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ─── CONNEXION ───────────────────────────────────────────────
app.post('/auth/login', async (req, res) => {
  const { email, motDePasse } = req.body;
  if (!email || !motDePasse) return res.status(400).json({ error: 'Email et mot de passe requis' });

  try {
    const result = await pool.query(
      `SELECT id, nom, email, mot_de_passe, role, adresse_defaut, solde, vehicule, disponible, note,
              adresse_vendeur, type_vendeur, description_vendeur, image_vendeur, actif
       FROM utilisateurs WHERE email=$1`, [email]
    );
    if (!result.rows.length) return res.status(401).json({ error: 'Identifiants incorrects' });
    const user = result.rows[0];
    if (!user.actif) return res.status(403).json({ error: 'Compte désactivé' });

    const valid = await bcrypt.compare(motDePasse, user.mot_de_passe);
    if (!valid) return res.status(401).json({ error: 'Identifiants incorrects' });

    delete user.mot_de_passe;
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, nom: user.nom }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ user, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ─── PROFIL ──────────────────────────────────────────────────
app.get('/users/me', auth(), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nom, email, role, date_inscription, adresse_defaut, solde, vehicule, disponible, note,
              adresse_vendeur, type_vendeur, description_vendeur, image_vendeur
       FROM utilisateurs WHERE id=$1`, [req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Utilisateur non trouvé' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.put('/users/me', auth(), async (req, res) => {
  const { nom, adresseDefaut, vehicule, disponible, adresseVendeur, typeVendeur, descriptionVendeur } = req.body;
  try {
    await pool.query(
      `UPDATE utilisateurs SET nom=COALESCE($1,nom), adresse_defaut=COALESCE($2,adresse_defaut),
       vehicule=COALESCE($3,vehicule), disponible=COALESCE($4,disponible),
       adresse_vendeur=COALESCE($5,adresse_vendeur), type_vendeur=COALESCE($6::type_vendeur,type_vendeur),
       description_vendeur=COALESCE($7,description_vendeur) WHERE id=$8`,
      [nom, adresseDefaut, vehicule, disponible, adresseVendeur, typeVendeur, descriptionVendeur, req.user.id]
    );
    const result = await pool.query('SELECT id,nom,email,role,adresse_defaut,vehicule,disponible,note,adresse_vendeur,type_vendeur,description_vendeur FROM utilisateurs WHERE id=$1', [req.user.id]);
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ─── VENDEURS (public) ───────────────────────────────────────
app.get('/vendeurs', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nom, adresse_vendeur as adresse, type_vendeur as type, description_vendeur as description, image_vendeur as image, note
       FROM utilisateurs WHERE role='VENDEUR' AND actif=TRUE ORDER BY nom`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.get('/vendeurs/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nom, adresse_vendeur as adresse, type_vendeur as type, description_vendeur as description, image_vendeur as image, note
       FROM utilisateurs WHERE id=$1 AND role='VENDEUR'`, [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Vendeur non trouvé' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ─── LIVREURS disponibles ────────────────────────────────────
app.get('/livreurs/disponibles', auth(['ADMIN']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nom, email, vehicule, note FROM utilisateurs WHERE role='LIVREUR' AND disponible=TRUE`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.put('/livreurs/disponibilite', auth(['LIVREUR']), async (req, res) => {
  const { disponible } = req.body;
  try {
    await pool.query('UPDATE utilisateurs SET disponible=$1 WHERE id=$2', [disponible, req.user.id]);
    res.json({ message: 'Disponibilité mise à jour', disponible });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ─── ADMIN - Gestion utilisateurs ───────────────────────────
app.get('/admin/users', auth(['ADMIN']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nom, email, role, date_inscription, actif, vehicule, disponible, note,
              adresse_vendeur, type_vendeur FROM utilisateurs ORDER BY date_inscription DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

app.put('/admin/users/:id/status', auth(['ADMIN']), async (req, res) => {
  const { actif } = req.body;
  try {
    await pool.query('UPDATE utilisateurs SET actif=$1 WHERE id=$2', [actif, req.params.id]);
    res.json({ message: 'Statut mis à jour' });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ─── VALIDATE TOKEN (used by gateway) ───────────────────────
app.post('/auth/validate', async (req, res) => {
  const { token } = req.body;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ valid: true, user: decoded });
  } catch {
    res.json({ valid: false });
  }
});

// ─── GET USER BY ID (internal) ──────────────────────────────
app.get('/users/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id,nom,email,role,adresse_defaut,vehicule,note,adresse_vendeur,type_vendeur FROM utilisateurs WHERE id=$1',
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Non trouvé' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`👤 User Service running on port ${PORT}`));
