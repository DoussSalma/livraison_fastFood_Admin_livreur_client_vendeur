import React, { useState, useEffect } from 'react';
import { livraisonAPI, trackingAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

const StatusBadge = ({ statut }) => <span className={`badge badge-${statut}`}>{statut?.replace(/_/g, ' ')}</span>;

export default function LivraisonsDisponiblesPage() {
  const [disponibles, setDisponibles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(null);
  const { addToast } = useToast();

  const fetchData = async () => {
    try {
      const r = await livraisonAPI.getDisponibles();
      setDisponibles(r.data);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
    const i = setInterval(fetchData, 15000);
    return () => clearInterval(i);
  }, []);

  const accepter = async (id) => {
    setAccepting(id);
    try {
      await livraisonAPI.accepter(id);
      addToast('🚴 Mission acceptée ! Bonne livraison !', 'success');
      fetchData();
    } catch (err) {
      addToast(err.response?.data?.error || 'Erreur', 'error');
    }
    setAccepting(null);
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">📦 Missions disponibles</h1>
        <p className="page-subtitle">{disponibles.length} mission(s) en attente</p>
      </div>
      <button className="btn btn-secondary btn-sm mb-16" onClick={fetchData}>🔄 Actualiser</button>

      {disponibles.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🎉</div>
          <div className="empty-title">Aucune mission disponible</div>
          <div className="empty-desc">Revenez dans quelques instants, de nouvelles commandes arrivent bientôt !</div>
        </div>
      ) : (
        <div className="orders-list">
          {disponibles.map(l => (
            <div key={l.id} className="order-card">
              <div className="order-header">
                <div>
                  <div className="order-id">Mission #{l.id.slice(0, 8)}</div>
                  <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>
                    🏪 <strong>{l.vendeur_nom}</strong> → 👤 {l.client_nom}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--gray-500)', marginTop: 4 }}>
                    📍 {l.adresse_livraison}
                  </div>
                </div>
                <StatusBadge statut={l.statut} />
              </div>
              <div style={{ display: 'flex', gap: 16, margin: '12px 0', flexWrap: 'wrap' }}>
                <div className="tracking-item" style={{ flex: 1, minWidth: 100 }}>
                  <div className="tracking-label">Distance</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{parseFloat(l.distance_km || 0).toFixed(1)} km</div>
                </div>
                <div className="tracking-item" style={{ flex: 1, minWidth: 100 }}>
                  <div className="tracking-label">Valeur commande</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--primary)' }}>{parseFloat(l.prix_total).toFixed(2)}€</div>
                </div>
                <div className="tracking-item" style={{ flex: 1, minWidth: 100 }}>
                  <div className="tracking-label">Retrait</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{l.vendeur_adresse || '—'}</div>
                </div>
              </div>
              <button
                className="btn btn-success btn-block"
                onClick={() => accepter(l.id)}
                disabled={accepting === l.id}
              >
                {accepting === l.id ? '⏳ Acceptation...' : '✅ Accepter cette mission'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MesLivraisonsPage() {
  const [livraisons, setLivraisons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(null);
  const [finishing, setFinishing] = useState(null);
  const { addToast } = useToast();

  const fetchData = async () => {
    try {
      const r = await livraisonAPI.getMes();
      setLivraisons(r.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const partagerPosition = async (livraisonId) => {
    if (!navigator.geolocation) return addToast('Géolocalisation non supportée', 'error');
    setSharing(livraisonId);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await trackingAPI.sendPosition(livraisonId, {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            vitesse: pos.coords.speed || Math.random() * 20 + 10
          });
          addToast('📍 Position partagée !', 'success');
        } catch { addToast('Erreur partage position', 'error'); }
        setSharing(null);
      },
      () => {
        // Simulate position if GPS not available
        trackingAPI.sendPosition(livraisonId, {
          latitude: 48.8566 + (Math.random() - 0.5) * 0.05,
          longitude: 2.3522 + (Math.random() - 0.5) * 0.05,
          vitesse: Math.random() * 25 + 5
        }).then(() => addToast('📍 Position simulée partagée !', 'info'));
        setSharing(null);
      }
    );
  };

  const terminer = async (id) => {
    setFinishing(id);
    try {
      await livraisonAPI.terminer(id);
      addToast('🎉 Livraison terminée !', 'success');
      fetchData();
    } catch (err) { addToast(err.response?.data?.error || 'Erreur', 'error'); }
    setFinishing(null);
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  const enCours = livraisons.filter(l => ['ACCEPTEE', 'EN_COURS'].includes(l.statut));
  const terminees = livraisons.filter(l => l.statut === 'LIVREE');

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">🚴 Mes livraisons</h1>
        <p className="page-subtitle">{livraisons.length} livraison(s) au total</p>
      </div>

      {enCours.length > 0 && (
        <>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: 'var(--primary)' }}>🔥 En cours</h2>
          <div className="orders-list mb-24">
            {enCours.map(l => (
              <div key={l.id} className="order-card" style={{ border: '2px solid var(--primary)' }}>
                <div className="order-header">
                  <div>
                    <div className="order-id">Livraison #{l.id.slice(0, 8)}</div>
                    <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>
                      👤 {l.client_nom} — {l.adresse_livraison}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--gray-500)' }}>🏪 {l.vendeur_nom}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <StatusBadge statut={l.statut} />
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--primary)', marginTop: 6 }}>{parseFloat(l.prix_total).toFixed(2)}€</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <button
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => partagerPosition(l.id)}
                    disabled={sharing === l.id}
                  >
                    {sharing === l.id ? '⏳...' : '📍 Partager position'}
                  </button>
                  <button
                    className="btn btn-success"
                    style={{ flex: 1 }}
                    onClick={() => terminer(l.id)}
                    disabled={finishing === l.id}
                  >
                    {finishing === l.id ? '⏳...' : '✅ Livraison effectuée'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>📜 Historique</h2>
      {terminees.length === 0 && enCours.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🚴</div>
          <div className="empty-title">Aucune livraison</div>
          <div className="empty-desc">Acceptez des missions pour commencer !</div>
        </div>
      ) : (
        <div className="orders-list">
          {terminees.map(l => (
            <div key={l.id} className="order-card">
              <div className="order-header">
                <div>
                  <div className="order-id">#{l.id.slice(0, 8)}</div>
                  <div style={{ fontSize: 13, color: 'var(--gray-600)' }}>👤 {l.client_nom}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <StatusBadge statut={l.statut} />
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary)', marginTop: 4 }}>{parseFloat(l.prix_total).toFixed(2)}€</div>
                  {l.date_fin && <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>{new Date(l.date_fin).toLocaleDateString('fr-FR')}</div>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
