import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { commandeAPI, livraisonAPI, vendeurAPI, produitAPI } from '../services/api';

const StatusBadge = ({ statut }) => <span className={`badge badge-${statut}`}>{statut?.replace('_', ' ')}</span>;

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [user]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (user.role === 'CLIENT') {
        const [orders, vendors] = await Promise.all([commandeAPI.getMes(), vendeurAPI.getAll()]);
        setData({ orders: orders.data, vendorCount: vendors.data.length });
      } else if (user.role === 'LIVREUR') {
        const [available, mine] = await Promise.all([livraisonAPI.getDisponibles(), livraisonAPI.getMes()]);
        setData({ available: available.data, mine: mine.data });
      } else if (user.role === 'VENDEUR') {
        const [orders, products] = await Promise.all([commandeAPI.getVendeur(), produitAPI.getByVendeur(user.id)]);
        setData({ orders: orders.data, products: products.data });
      } else if (user.role === 'ADMIN') {
        const [orders, livraisons] = await Promise.all([commandeAPI.getAll(), livraisonAPI.getAll()]);
        setData({ orders: orders.data, livraisons: livraisons.data });
      }
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  const roleEmojis = { CLIENT: '🛍️', LIVREUR: '🚴', VENDEUR: '🏪', ADMIN: '⚙️' };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">{roleEmojis[user.role]} Bonjour, {user.nom} !</h1>
        <p className="page-subtitle">Tableau de bord {user.role.toLowerCase()}</p>
      </div>

      {user.role === 'CLIENT' && <ClientDash data={data} />}
      {user.role === 'LIVREUR' && <LivreurDash data={data} />}
      {user.role === 'VENDEUR' && <VendeurDash data={data} />}
      {user.role === 'ADMIN' && <AdminDash data={data} />}
    </div>
  );
}

function ClientDash({ data }) {
  const { orders = [], vendorCount = 0 } = data;
  const pending = orders.filter(o => !['LIVREE','ANNULEE'].includes(o.statut)).length;
  const total = orders.reduce((s, o) => s + parseFloat(o.prix_total || 0), 0);

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon orange">🏪</div>
          <div><div className="stat-value">{vendorCount}</div><div className="stat-label">Restaurants disponibles</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon blue">📋</div>
          <div><div className="stat-value">{orders.length}</div><div className="stat-label">Commandes totales</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">⏳</div>
          <div><div className="stat-value">{pending}</div><div className="stat-label">En cours</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple">💰</div>
          <div><div className="stat-value">{total.toFixed(2)}€</div><div className="stat-label">Total dépensé</div></div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <Link to="/vendeurs" className="card" style={{ textDecoration: 'none', cursor: 'pointer', transition: 'all 0.2s' }}
          onMouseOver={e => e.currentTarget.style.boxShadow = 'var(--shadow-lg)'}
          onMouseOut={e => e.currentTarget.style.boxShadow = ''}>
          <div className="card-body" style={{ textAlign: 'center', padding: 32 }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🍕</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--gray-800)' }}>Commander maintenant</div>
            <div style={{ color: 'var(--gray-500)', fontSize: 14, marginTop: 6 }}>Parcourir les restaurants</div>
            <div className="btn btn-primary" style={{ marginTop: 16, display: 'inline-flex' }}>Voir les restaurants →</div>
          </div>
        </Link>

        <div className="card">
          <div className="card-header"><h3 style={{ fontSize: 16, fontWeight: 700 }}>📋 Dernières commandes</h3></div>
          <div className="card-body" style={{ padding: 0 }}>
            {orders.slice(0, 4).length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--gray-400)' }}>Aucune commande</div>
            ) : orders.slice(0, 4).map(o => (
              <div key={o.id} style={{ padding: '12px 20px', borderBottom: '1px solid var(--gray-100)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>#{o.id.slice(0,8)}</div>
                  <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{o.vendeur_nom}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{parseFloat(o.prix_total).toFixed(2)}€</span>
                  <span className={`badge badge-${o.statut}`}>{o.statut}</span>
                </div>
              </div>
            ))}
          </div>
          {orders.length > 0 && <div className="card-footer"><Link to="/mes-commandes" style={{ color: 'var(--primary)', fontSize: 13, fontWeight: 600 }}>Voir toutes →</Link></div>}
        </div>
      </div>
    </>
  );
}

function LivreurDash({ data }) {
  const { available = [], mine = [] } = data;
  const livrees = mine.filter(l => l.statut === 'LIVREE').length;
  const enCours = mine.filter(l => l.statut === 'EN_COURS' || l.statut === 'ACCEPTEE').length;

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon orange">📦</div><div><div className="stat-value">{available.length}</div><div className="stat-label">Missions disponibles</div></div></div>
        <div className="stat-card"><div className="stat-icon blue">🚴</div><div><div className="stat-value">{enCours}</div><div className="stat-label">En cours</div></div></div>
        <div className="stat-card"><div className="stat-icon green">✅</div><div><div className="stat-value">{livrees}</div><div className="stat-label">Livrées</div></div></div>
        <div className="stat-card"><div className="stat-icon purple">⭐</div><div><div className="stat-value">{mine.length}</div><div className="stat-label">Total missions</div></div></div>
      </div>

      {available.length > 0 && (
        <div className="card">
          <div className="card-header"><h3 style={{ fontSize: 16, fontWeight: 700 }}>🔥 Missions disponibles</h3></div>
          {available.slice(0, 3).map(l => (
            <div key={l.id} style={{ padding: '14px 20px', borderBottom: '1px solid var(--gray-100)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{l.client_nom} → {l.adresse_livraison?.slice(0,40)}</div>
                <div style={{ fontSize: 12, color: 'var(--gray-400)' }}>📍 {l.distance_km}km · 💰 {parseFloat(l.prix_total).toFixed(2)}€</div>
              </div>
              <Link to="/livraisons-disponibles" className="btn btn-success btn-sm">Voir</Link>
            </div>
          ))}
          <div className="card-footer"><Link to="/livraisons-disponibles" style={{ color: 'var(--primary)', fontSize: 13, fontWeight: 600 }}>Voir toutes →</Link></div>
        </div>
      )}
    </>
  );
}

function VendeurDash({ data }) {
  const { orders = [], products = [] } = data;
  const today = orders.filter(o => new Date(o.date_creation).toDateString() === new Date().toDateString()).length;
  const revenue = orders.filter(o => o.statut === 'LIVREE').reduce((s, o) => s + parseFloat(o.prix_total || 0), 0);
  const pending = orders.filter(o => o.statut === 'CREE').length;

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon orange">🛎️</div><div><div className="stat-value">{today}</div><div className="stat-label">Commandes aujourd'hui</div></div></div>
        <div className="stat-card"><div className="stat-icon blue">⏳</div><div><div className="stat-value">{pending}</div><div className="stat-label">En attente</div></div></div>
        <div className="stat-card"><div className="stat-icon green">💰</div><div><div className="stat-value">{revenue.toFixed(2)}€</div><div className="stat-label">Chiffre d'affaires</div></div></div>
        <div className="stat-card"><div className="stat-icon purple">🍽️</div><div><div className="stat-value">{products.length}</div><div className="stat-label">Produits actifs</div></div></div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>🛎️ Commandes récentes</h3>
            <Link to="/commandes-vendeur" className="btn btn-secondary btn-sm">Tout voir</Link>
          </div>
          {orders.slice(0,5).map(o => (
            <div key={o.id} style={{ padding: '12px 20px', borderBottom: '1px solid var(--gray-100)', display: 'flex', justifyContent: 'space-between' }}>
              <div><div style={{ fontSize: 13, fontWeight: 600 }}>{o.client_nom}</div><div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{parseFloat(o.prix_total).toFixed(2)}€</div></div>
              <span className={`badge badge-${o.statut}`}>{o.statut}</span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>🍽️ Mes produits</h3>
            <Link to="/mes-produits" className="btn btn-primary btn-sm">+ Ajouter</Link>
          </div>
          {products.slice(0,5).map(p => (
            <div key={p.id} style={{ padding: '10px 20px', borderBottom: '1px solid var(--gray-100)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: 20 }}>{p.image || '🍽️'}</span>
                <div><div style={{ fontSize: 13, fontWeight: 600 }}>{p.nom}</div><div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{p.categorie}</div></div>
              </div>
              <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{parseFloat(p.prix).toFixed(2)}€</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function AdminDash({ data }) {
  const { orders = [], livraisons = [] } = data;
  const livrees = orders.filter(o => o.statut === 'LIVREE').length;
  const enCours = orders.filter(o => o.statut === 'EN_COURS').length;
  const revenue = orders.filter(o => o.statut === 'LIVREE').reduce((s, o) => s + parseFloat(o.prix_total || 0), 0);

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon orange">📋</div><div><div className="stat-value">{orders.length}</div><div className="stat-label">Commandes totales</div></div></div>
        <div className="stat-card"><div className="stat-icon green">✅</div><div><div className="stat-value">{livrees}</div><div className="stat-label">Livrées</div></div></div>
        <div className="stat-card"><div className="stat-icon blue">🚚</div><div><div className="stat-value">{enCours}</div><div className="stat-label">En cours</div></div></div>
        <div className="stat-card"><div className="stat-icon purple">💰</div><div><div className="stat-value">{revenue.toFixed(2)}€</div><div className="stat-label">Chiffre d'affaires</div></div></div>
      </div>

      <div className="card">
        <div className="card-header"><h3 style={{ fontSize: 16, fontWeight: 700 }}>📋 Commandes récentes</h3></div>
        <div className="table-container">
          <table>
            <thead><tr><th>ID</th><th>Client</th><th>Vendeur</th><th>Total</th><th>Statut</th></tr></thead>
            <tbody>
              {orders.slice(0, 10).map(o => (
                <tr key={o.id}>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>#{o.id.slice(0,8)}</td>
                  <td>{o.client_nom}</td>
                  <td>{o.vendeur_nom}</td>
                  <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{parseFloat(o.prix_total).toFixed(2)}€</td>
                  <td><span className={`badge badge-${o.statut}`}>{o.statut}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
