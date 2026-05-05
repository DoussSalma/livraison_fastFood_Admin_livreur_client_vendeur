import React, { useState, useEffect } from 'react';
import { commandeAPI, livraisonAPI, trackingAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

const StatusBadge = ({ statut }) => <span className={`badge badge-${statut}`}>{statut?.replace(/_/g, ' ')}</span>;

const STATUT_STEPS = ['CREE', 'CONFIRMEE', 'EN_PREPARATION', 'EN_COURS', 'LIVREE'];

function TrackingPanel({ commandeId }) {
  const [livraison, setLivraison] = useState(null);
  const [position, setPosition] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const l = await livraisonAPI.getByCommande(commandeId);
        setLivraison(l.data);
        if (l.data.id) {
          try {
            const p = await trackingAPI.getPosition(l.data.id);
            setPosition(p.data);
          } catch {}
        }
      } catch {}
      setLoading(false);
    };
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [commandeId]);

  if (loading) return <div style={{ padding: 12, textAlign: 'center', color: 'var(--gray-400)' }}>Chargement...</div>;
  if (!livraison) return <div style={{ padding: 12, color: 'var(--gray-400)', fontSize: 13 }}>Livraison en cours de création...</div>;

  return (
    <div style={{ marginTop: 16 }}>
      <div className="tracking-map">
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🗺️</div>
          <div style={{ fontSize: 14 }}>
            {livraison.livreur_nom ? `🚴 ${livraison.livreur_nom}` : 'En attente d\'un livreur'}
          </div>
          {position && (
            <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
              📍 {parseFloat(position.latitude).toFixed(4)}, {parseFloat(position.longitude).toFixed(4)}
            </div>
          )}
        </div>
      </div>
      <div className="tracking-info">
        <div className="tracking-item">
          <div className="tracking-label">Livreur</div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{livraison.livreur_nom || '—'}</div>
          {livraison.vehicule && <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{livraison.vehicule}</div>}
        </div>
        <div className="tracking-item">
          <div className="tracking-label">Statut livraison</div>
          <StatusBadge statut={livraison.statut} />
        </div>
        {position && (
          <>
            <div className="tracking-item">
              <div className="tracking-label">Dernière position</div>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{new Date(position.timestamp).toLocaleTimeString('fr-FR')}</div>
            </div>
            <div className="tracking-item">
              <div className="tracking-label">Vitesse</div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{position.vitesse ? `${position.vitesse} km/h` : '—'}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function OrderCard({ commande, expanded, onToggle }) {
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    if (expanded && !detail) {
      commandeAPI.getById(commande.id).then(r => setDetail(r.data)).catch(() => {});
    }
  }, [expanded]);

  const stepIndex = STATUT_STEPS.indexOf(commande.statut);
  const isActive = !['LIVREE', 'ANNULEE'].includes(commande.statut);

  return (
    <div className="order-card">
      <div className="order-header" onClick={onToggle} style={{ cursor: 'pointer' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 20 }}>{commande.vendeur_image || '🏪'}</span>
            <div>
              <div className="order-id">#{commande.id.slice(0, 8)}</div>
              <div className="order-vendor">📍 {commande.vendeur_nom}</div>
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <StatusBadge statut={commande.statut} />
          <div className="order-total" style={{ marginTop: 6 }}>{parseFloat(commande.prix_total).toFixed(2)}€</div>
          <div className="order-date">{new Date(commande.date_creation).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
        </div>
      </div>

      {/* Progress bar */}
      {commande.statut !== 'ANNULEE' && (
        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
            <div style={{ position: 'absolute', top: 10, left: 0, right: 0, height: 2, background: 'var(--gray-200)', zIndex: 0 }} />
            <div style={{ position: 'absolute', top: 10, left: 0, width: `${Math.max(0, stepIndex / (STATUT_STEPS.length - 1)) * 100}%`, height: 2, background: 'var(--primary)', zIndex: 1, transition: 'width 0.5s' }} />
            {STATUT_STEPS.map((s, i) => (
              <div key={s} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 2, flex: 1 }}>
                <div style={{ width: 20, height: 20, borderRadius: '50%', background: i <= stepIndex ? 'var(--primary)' : 'var(--gray-200)', border: '2px solid white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: 'white', fontWeight: 700, boxShadow: '0 0 0 2px ' + (i <= stepIndex ? 'var(--primary)' : 'var(--gray-300)') }}>
                  {i < stepIndex ? '✓' : i === stepIndex ? '●' : ''}
                </div>
                <div style={{ fontSize: 9, marginTop: 4, color: i <= stepIndex ? 'var(--primary)' : 'var(--gray-400)', fontWeight: i === stepIndex ? 700 : 400, textAlign: 'center', maxWidth: 60 }}>
                  {s.replace(/_/g, ' ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {expanded && (
        <div style={{ marginTop: 20, borderTop: '1px solid var(--gray-100)', paddingTop: 16 }}>
          <div style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 8 }}>📍 {commande.adresse_livraison}</div>
          {detail?.articles && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, color: 'var(--gray-600)' }}>Articles commandés :</div>
              {detail.articles.map(a => (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '4px 0', borderBottom: '1px solid var(--gray-100)' }}>
                  <span>{a.image || ''} {a.nom_produit} × {a.quantite}</span>
                  <span style={{ fontWeight: 600 }}>{(a.prix_unitaire * a.quantite).toFixed(2)}€</span>
                </div>
              ))}
            </div>
          )}

          {isActive && <TrackingPanel commandeId={commande.id} />}
        </div>
      )}

      <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>📏 {commande.distance_km} km</span>
        <button className="btn btn-secondary btn-sm" onClick={onToggle}>
          {expanded ? '▲ Masquer' : '▼ Détails'}
        </button>
      </div>
    </div>
  );
}

export default function MesCommandesPage() {
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    commandeAPI.getMes().then(r => setCommandes(r.data)).finally(() => setLoading(false));
    const interval = setInterval(() => {
      commandeAPI.getMes().then(r => setCommandes(r.data));
    }, 20000);
    return () => clearInterval(interval);
  }, []);

  const filtered = filter ? commandes.filter(c => c.statut === filter) : commandes;

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">📋 Mes commandes</h1>
        <p className="page-subtitle">{commandes.length} commande(s) au total</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {['', 'CREE', 'CONFIRMEE', 'EN_PREPARATION', 'EN_COURS', 'LIVREE', 'ANNULEE'].map(s => (
          <button key={s} className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter(s)}>
            {s || 'Toutes'}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📭</div>
          <div className="empty-title">Aucune commande</div>
          <div className="empty-desc">Commandez depuis un restaurant pour démarrer !</div>
        </div>
      ) : (
        <div className="orders-list">
          {filtered.map(c => (
            <OrderCard key={c.id} commande={c} expanded={expanded === c.id} onToggle={() => setExpanded(expanded === c.id ? null : c.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
