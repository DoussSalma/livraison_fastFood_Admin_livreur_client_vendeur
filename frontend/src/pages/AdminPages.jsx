import React, { useState, useEffect } from 'react';
import { adminAPI, commandeAPI, livraisonAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

const StatusBadge = ({ statut }) => <span className={`badge badge-${statut}`}>{statut?.replace(/_/g, ' ')}</span>;

// ─── Admin Users ─────────────────────────────────────────────
export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const { addToast } = useToast();

  const fetchData = () => adminAPI.getUsers().then(r => setUsers(r.data)).finally(() => setLoading(false));
  useEffect(() => { fetchData(); }, []);

  const toggleUser = async (id, actif) => {
    try {
      await adminAPI.toggleUser(id, !actif);
      addToast(`Utilisateur ${actif ? 'désactivé' : 'activé'}`, 'success');
      fetchData();
    } catch { addToast('Erreur', 'error'); }
  };

  const filtered = users.filter(u => {
    const matchSearch = u.nom.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const matchRole = !filterRole || u.role === filterRole;
    return matchSearch && matchRole;
  });

  const roleEmojis = { CLIENT: '🛍️', LIVREUR: '🚴', VENDEUR: '🏪', ADMIN: '⚙️' };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">👥 Gestion des utilisateurs</h1>
        <p className="page-subtitle">{users.length} utilisateur(s) enregistré(s)</p>
      </div>

      <div className="stats-grid mb-24">
        {['CLIENT', 'LIVREUR', 'VENDEUR', 'ADMIN'].map(role => (
          <div key={role} className="stat-card" onClick={() => setFilterRole(filterRole === role ? '' : role)} style={{ cursor: 'pointer' }}>
            <div className="stat-icon orange">{roleEmojis[role]}</div>
            <div><div className="stat-value">{users.filter(u => u.role === role).length}</div><div className="stat-label">{role}s</div></div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <input className="form-control" style={{ maxWidth: 300 }} placeholder="🔍 Rechercher..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="form-control" style={{ maxWidth: 160 }} value={filterRole} onChange={e => setFilterRole(e.target.value)}>
          <option value="">Tous les rôles</option>
          <option>CLIENT</option><option>LIVREUR</option><option>VENDEUR</option><option>ADMIN</option>
        </select>
      </div>

      <div className="card table-container">
        <table>
          <thead>
            <tr><th>Utilisateur</th><th>Email</th><th>Rôle</th><th>Détails</th><th>Inscription</th><th>Statut</th><th>Action</th></tr>
          </thead>
          <tbody>
            {filtered.map(u => (
              <tr key={u.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 22 }}>{roleEmojis[u.role]}</span>
                    <span style={{ fontWeight: 600 }}>{u.nom}</span>
                  </div>
                </td>
                <td style={{ color: 'var(--gray-500)', fontSize: 13 }}>{u.email}</td>
                <td><span className={`badge badge-${u.role === 'CLIENT' ? 'CONFIRMEE' : u.role === 'LIVREUR' ? 'LIVREE' : u.role === 'VENDEUR' ? 'EN_PREPARATION' : 'CREE'}`}>{u.role}</span></td>
                <td style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                  {u.vehicule && `🚴 ${u.vehicule}`}
                  {u.type_vendeur && `🏪 ${u.type_vendeur}`}
                  {u.note && ` ⭐${parseFloat(u.note).toFixed(1)}`}
                </td>
                <td style={{ fontSize: 12, color: 'var(--gray-400)' }}>{new Date(u.date_inscription).toLocaleDateString('fr-FR')}</td>
                <td><span className={`badge ${u.actif ? 'badge-LIVREE' : 'badge-ANNULEE'}`}>{u.actif ? '✅ Actif' : '❌ Inactif'}</span></td>
                <td>
                  <button className={`btn btn-sm ${u.actif ? 'btn-danger' : 'btn-success'}`} onClick={() => toggleUser(u.id, u.actif)}>
                    {u.actif ? '🚫 Désactiver' : '✅ Activer'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Admin Commandes ─────────────────────────────────────────
export function AdminCommandesPage() {
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const { addToast } = useToast();

  const fetchData = () => commandeAPI.getAll().then(r => setCommandes(r.data)).finally(() => setLoading(false));
  useEffect(() => { fetchData(); }, []);

  const changeStatut = async (id, statut) => {
    try {
      await commandeAPI.changeStatut(id, statut);
      addToast('Statut mis à jour', 'success');
      fetchData();
    } catch { addToast('Erreur', 'error'); }
  };

  const filtered = filter ? commandes.filter(c => c.statut === filter) : commandes;
  const totalRevenu = commandes.filter(c => c.statut === 'LIVREE').reduce((s, c) => s + parseFloat(c.prix_total || 0), 0);

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">📋 Toutes les commandes</h1>
        <p className="page-subtitle">{commandes.length} commande(s) · Revenu total: <strong style={{ color: 'var(--primary)' }}>{totalRevenu.toFixed(2)}€</strong></p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {['', 'CREE', 'CONFIRMEE', 'EN_PREPARATION', 'EN_COURS', 'LIVREE', 'ANNULEE'].map(s => (
          <button key={s} className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter(s)}>
            {s || 'Toutes'} {s && `(${commandes.filter(c => c.statut === s).length})`}
          </button>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={fetchData}>🔄</button>
      </div>

      <div className="card table-container">
        <table>
          <thead>
            <tr><th>ID</th><th>Client</th><th>Vendeur</th><th>Adresse</th><th>Total</th><th>Statut</th><th>Date</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {filtered.map(c => (
              <tr key={c.id}>
                <td style={{ fontFamily: 'monospace', fontSize: 12 }}>#{c.id.slice(0,8)}</td>
                <td style={{ fontWeight: 600 }}>{c.client_nom}</td>
                <td style={{ color: 'var(--gray-600)' }}>{c.vendeur_nom}</td>
                <td style={{ fontSize: 12, color: 'var(--gray-500)', maxWidth: 150 }}>{c.adresse_livraison}</td>
                <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{parseFloat(c.prix_total).toFixed(2)}€</td>
                <td><StatusBadge statut={c.statut} /></td>
                <td style={{ fontSize: 12, color: 'var(--gray-400)' }}>{new Date(c.date_creation).toLocaleDateString('fr-FR')}</td>
                <td>
                  {c.statut === 'CREE' && <button className="btn btn-primary btn-sm" onClick={() => changeStatut(c.id, 'CONFIRMEE')}>Confirmer</button>}
                  {c.statut === 'CONFIRMEE' && <button className="btn btn-secondary btn-sm" onClick={() => changeStatut(c.id, 'EN_PREPARATION')}>En prép.</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Admin Livraisons ────────────────────────────────────────
export function AdminLivraisonsPage() {
  const [livraisons, setLivraisons] = useState([]);
  const [livreurs, setLivreurs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(null);
  const { addToast } = useToast();

  const fetchData = async () => {
    const [l, lv] = await Promise.all([livraisonAPI.getAll(), adminAPI.getLivreurs().catch(() => ({ data: [] }))]);
    setLivraisons(l.data);
    setLivreurs(lv.data);
    setLoading(false);
  };
  useEffect(() => { fetchData(); }, []);

  const assigner = async (livraisonId, livreurId) => {
    if (!livreurId) return;
    setAssigning(livraisonId);
    try {
      await livraisonAPI.assigner(livraisonId, livreurId);
      addToast('Livreur assigné !', 'success');
      fetchData();
    } catch { addToast('Erreur', 'error'); }
    setAssigning(null);
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  const sans_livreur = livraisons.filter(l => !l.livreur_nom && l.statut === 'EN_ATTENTE');
  const en_cours = livraisons.filter(l => ['ACCEPTEE', 'EN_COURS'].includes(l.statut));
  const terminees = livraisons.filter(l => l.statut === 'LIVREE');

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">🚚 Gestion des livraisons</h1>
        <p className="page-subtitle">{livraisons.length} livraison(s) · {livreurs.length} livreur(s) disponible(s)</p>
      </div>

      <div className="stats-grid mb-24">
        <div className="stat-card"><div className="stat-icon orange">⏳</div><div><div className="stat-value">{sans_livreur.length}</div><div className="stat-label">Sans livreur</div></div></div>
        <div className="stat-card"><div className="stat-icon blue">🚴</div><div><div className="stat-value">{en_cours.length}</div><div className="stat-label">En cours</div></div></div>
        <div className="stat-card"><div className="stat-icon green">✅</div><div><div className="stat-value">{terminees.length}</div><div className="stat-label">Livrées</div></div></div>
        <div className="stat-card"><div className="stat-icon purple">👤</div><div><div className="stat-value">{livreurs.length}</div><div className="stat-label">Livreurs dispo</div></div></div>
      </div>

      {sans_livreur.length > 0 && (
        <>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: 'var(--danger)' }}>⚠️ En attente d'assignation</h2>
          <div className="card table-container mb-24">
            <table>
              <thead><tr><th>ID</th><th>Client</th><th>Vendeur</th><th>Adresse</th><th>Total</th><th>Assigner un livreur</th></tr></thead>
              <tbody>
                {sans_livreur.map(l => (
                  <tr key={l.id}>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>#{l.id.slice(0,8)}</td>
                    <td style={{ fontWeight: 600 }}>{l.client_nom}</td>
                    <td>{l.vendeur_nom}</td>
                    <td style={{ fontSize: 12, color: 'var(--gray-500)' }}>{l.adresse_livraison}</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{parseFloat(l.prix_total).toFixed(2)}€</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <select className="form-control" style={{ fontSize: 13, padding: '6px 10px' }} defaultValue="" onChange={e => assigner(l.id, e.target.value)} disabled={assigning === l.id}>
                          <option value="">Choisir un livreur...</option>
                          {livreurs.map(lv => <option key={lv.id} value={lv.id}>{lv.nom} ({lv.vehicule || 'N/A'}) ⭐{parseFloat(lv.note || 5).toFixed(1)}</option>)}
                        </select>
                        {assigning === l.id && <span style={{ fontSize: 12, color: 'var(--gray-400)', alignSelf: 'center' }}>⏳</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>📋 Toutes les livraisons</h2>
      <div className="card table-container">
        <table>
          <thead><tr><th>ID</th><th>Client</th><th>Vendeur</th><th>Livreur</th><th>Statut</th><th>Début</th><th>Fin</th></tr></thead>
          <tbody>
            {livraisons.map(l => (
              <tr key={l.id}>
                <td style={{ fontFamily: 'monospace', fontSize: 12 }}>#{l.id.slice(0,8)}</td>
                <td>{l.client_nom}</td>
                <td>{l.vendeur_nom}</td>
                <td>{l.livreur_nom ? `🚴 ${l.livreur_nom}` : <span style={{ color: 'var(--gray-300)' }}>—</span>}</td>
                <td><StatusBadge statut={l.statut} /></td>
                <td style={{ fontSize: 12, color: 'var(--gray-400)' }}>{l.date_debut ? new Date(l.date_debut).toLocaleString('fr-FR') : '—'}</td>
                <td style={{ fontSize: 12, color: 'var(--gray-400)' }}>{l.date_fin ? new Date(l.date_fin).toLocaleString('fr-FR') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
