import React, { useState, useEffect } from 'react';
import { commandeAPI, livraisonAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

const StatusBadge = ({ statut }) => <span className={`badge badge-${statut}`}>{statut?.replace(/_/g, ' ')}</span>;

const NEXT_STATUT = {
  CREE: 'CONFIRMEE',
  CONFIRMEE: 'EN_PREPARATION',
  EN_PREPARATION: 'EN_COURS',
};

const STATUT_LABELS = {
  CREE: '✅ Confirmer',
  CONFIRMEE: '👨‍🍳 En préparation',
  EN_PREPARATION: '🚴 Prêt pour livraison',
};

export default function CommandesVendeurPage() {
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [detail, setDetail] = useState({});
  const [updating, setUpdating] = useState(null);
  const [filterStatut, setFilterStatut] = useState('');
  const { addToast } = useToast();

  const fetchData = async () => {
    try {
      const r = await commandeAPI.getVendeur();
      setCommandes(r.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
    const i = setInterval(fetchData, 20000);
    return () => clearInterval(i);
  }, []);

  const toggleExpand = async (id) => {
    const next = expanded === id ? null : id;
    setExpanded(next);
    if (next && !detail[id]) {
      try {
        const r = await commandeAPI.getById(id);
        setDetail(d => ({ ...d, [id]: r.data }));
      } catch {}
    }
  };

  const changerStatut = async (id, statut) => {
    setUpdating(id);
    try {
      await commandeAPI.changeStatut(id, statut);
      if (statut === 'EN_COURS') {
        // Create livraison
        try { await livraisonAPI.creer(id); } catch {}
      }
      addToast(`Statut → ${statut}`, 'success');
      fetchData();
    } catch (err) { addToast(err.response?.data?.error || 'Erreur', 'error'); }
    setUpdating(null);
  };

  const annuler = async (id) => {
    if (!confirm('Annuler cette commande ?')) return;
    await changerStatut(id, 'ANNULEE');
  };

  const filtered = filterStatut ? commandes.filter(c => c.statut === filterStatut) : commandes;

  const stats = {
    total: commandes.length,
    nouvelles: commandes.filter(c => c.statut === 'CREE').length,
    enCours: commandes.filter(c => ['CONFIRMEE', 'EN_PREPARATION', 'EN_COURS'].includes(c.statut)).length,
    livrees: commandes.filter(c => c.statut === 'LIVREE').length,
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">🛎️ Commandes reçues</h1>
        <p className="page-subtitle">Gérez vos commandes en temps réel</p>
      </div>

      <div className="stats-grid mb-24">
        <div className="stat-card"><div className="stat-icon orange">📋</div><div><div className="stat-value">{stats.total}</div><div className="stat-label">Total</div></div></div>
        <div className="stat-card"><div className="stat-icon blue">🆕</div><div><div className="stat-value">{stats.nouvelles}</div><div className="stat-label">Nouvelles</div></div></div>
        <div className="stat-card"><div className="stat-icon purple">⏳</div><div><div className="stat-value">{stats.enCours}</div><div className="stat-label">En cours</div></div></div>
        <div className="stat-card"><div className="stat-icon green">✅</div><div><div className="stat-value">{stats.livrees}</div><div className="stat-label">Livrées</div></div></div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {['', 'CREE', 'CONFIRMEE', 'EN_PREPARATION', 'EN_COURS', 'LIVREE', 'ANNULEE'].map(s => (
          <button key={s} className={`btn btn-sm ${filterStatut === s ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilterStatut(s)}>
            {s || 'Toutes'}
          </button>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={fetchData}>🔄</button>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🛎️</div>
          <div className="empty-title">Aucune commande</div>
          <div className="empty-desc">Les nouvelles commandes apparaîtront ici</div>
        </div>
      ) : (
        <div className="orders-list">
          {filtered.map(c => (
            <div key={c.id} className="order-card" style={{ borderLeft: c.statut === 'CREE' ? '4px solid var(--primary)' : undefined }}>
              <div className="order-header" onClick={() => toggleExpand(c.id)} style={{ cursor: 'pointer' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 20 }}>👤</span>
                    <div>
                      <div className="order-id">{c.client_nom}</div>
                      <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{new Date(c.date_creation).toLocaleString('fr-FR')}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--gray-500)', marginTop: 6 }}>📍 {c.adresse_livraison}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <StatusBadge statut={c.statut} />
                  <div className="order-total" style={{ marginTop: 6 }}>{parseFloat(c.prix_total).toFixed(2)}€</div>
                </div>
              </div>

              {expanded === c.id && detail[c.id] && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--gray-100)' }}>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Articles commandés :</div>
                  {detail[c.id].articles?.map(a => (
                    <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--gray-100)' }}>
                      <span>{a.image || ''} {a.nom_produit} × {a.quantite}</span>
                      <span style={{ fontWeight: 600 }}>{(a.prix_unitaire * a.quantite).toFixed(2)}€</span>
                    </div>
                  ))}
                  {c.note_client && (
                    <div style={{ marginTop: 10, padding: 10, background: 'var(--gray-50)', borderRadius: 'var(--radius-sm)', fontSize: 13 }}>
                      📝 Note: {c.note_client}
                    </div>
                  )}
                </div>
              )}

              {!['LIVREE', 'ANNULEE', 'EN_COURS'].includes(c.statut) && (
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  {NEXT_STATUT[c.statut] && (
                    <button
                      className="btn btn-primary"
                      style={{ flex: 2 }}
                      onClick={() => changerStatut(c.id, NEXT_STATUT[c.statut])}
                      disabled={updating === c.id}
                    >
                      {updating === c.id ? '⏳...' : STATUT_LABELS[c.statut]}
                    </button>
                  )}
                  <button className="btn btn-danger btn-sm" onClick={() => annuler(c.id)} disabled={updating === c.id}>Annuler</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
