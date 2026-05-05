import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { vendeurAPI } from '../services/api';

export default function VendeursPage() {
  const [vendeurs, setVendeurs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    vendeurAPI.getAll().then(r => setVendeurs(r.data)).finally(() => setLoading(false));
  }, []);

  const filtered = vendeurs.filter(v => {
    const matchSearch = v.nom.toLowerCase().includes(search.toLowerCase()) || v.description?.toLowerCase().includes(search.toLowerCase());
    const matchFilter = !filter || v.type === filter;
    return matchSearch && matchFilter;
  });

  const types = [...new Set(vendeurs.map(v => v.type).filter(Boolean))];

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">🏪 Restaurants & Boutiques</h1>
        <p className="page-subtitle">Choisissez où commander</p>
      </div>

      {/* Search & Filter */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
        <input
          className="form-control"
          style={{ maxWidth: 320 }}
          placeholder="🔍 Rechercher un restaurant..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="form-control" style={{ maxWidth: 200 }} value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Tous les types</option>
          {types.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        {(search || filter) && (
          <button className="btn btn-secondary" onClick={() => { setSearch(''); setFilter(''); }}>✕ Réinitialiser</button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <div className="empty-title">Aucun résultat</div>
          <div className="empty-desc">Essayez un autre terme de recherche</div>
        </div>
      ) : (
        <div className="vendors-grid">
          {filtered.map(v => (
            <div key={v.id} className="vendor-card" onClick={() => navigate(`/vendeur/${v.id}`)}>
              <div className="vendor-banner">{v.image || '🏪'}</div>
              <div className="vendor-info">
                <div className="vendor-name">{v.nom}</div>
                <div className="vendor-meta">
                  <span className="vendor-type">{v.type}</span>
                  {v.note && <span className="vendor-rating">⭐ {parseFloat(v.note).toFixed(1)}</span>}
                </div>
                {v.description && <div className="vendor-desc">{v.description}</div>}
                {v.adresse && <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 6 }}>📍 {v.adresse}</div>}
                <div className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>Voir le menu →</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
