import React, { useState, useEffect } from 'react';
import { produitAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMOJI_OPTIONS = ['🍕', '🍔', '🍣', '🍜', '🥗', '🍱', '🌮', '🥪', '🍗', '🥩', '🍟', '🌭', '🍝', '🥘', '🍛', '🍤', '🍙', '🧆', '🥙', '🧀', '🥐', '🥖', '🍰', '🎂', '🍮', '🍩', '🍦', '🧁', '🥤', '🍵', '☕', '🧃', '📦'];

function ProductModal({ produit, onClose, onSave }) {
  const [form, setForm] = useState(produit || { nom: '', description: '', prix: '', categorie: '', image: '🍽️', disponible: true });
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.nom || !form.prix) return addToast('Nom et prix requis', 'error');
    setLoading(true);
    try {
      if (produit?.id) {
        await produitAPI.update(produit.id, form);
        addToast('✅ Produit mis à jour !', 'success');
      } else {
        await produitAPI.create({ ...form, prix: parseFloat(form.prix) });
        addToast('✅ Produit créé !', 'success');
      }
      onSave();
      onClose();
    } catch (err) { addToast(err.response?.data?.error || 'Erreur', 'error'); }
    setLoading(false);
  };

  return (
    <div className="modal-overlay center" onClick={onClose}>
      <div className="modal center-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <div className="modal-title">{produit?.id ? '✏️ Modifier produit' : '➕ Nouveau produit'}</div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 56 }}>{form.image}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 8 }}>
            {EMOJI_OPTIONS.map(e => (
              <button key={e} onClick={() => set('image', e)} style={{ fontSize: 20, background: form.image === e ? 'var(--primary-light)' : 'transparent', border: form.image === e ? '2px solid var(--primary)' : '2px solid transparent', borderRadius: 6, padding: 2, cursor: 'pointer' }}>{e}</button>
            ))}
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Nom du produit *</label>
            <input className="form-control" placeholder="Ex: Pizza Margherita" value={form.nom} onChange={e => set('nom', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Prix (€) *</label>
            <input className="form-control" type="number" step="0.01" min="0" placeholder="9.90" value={form.prix} onChange={e => set('prix', e.target.value)} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Catégorie</label>
            <input className="form-control" placeholder="Ex: Pizzas, Boissons..." value={form.categorie} onChange={e => set('categorie', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Disponible</label>
            <select className="form-control" value={form.disponible} onChange={e => set('disponible', e.target.value === 'true')}>
              <option value="true">✅ Oui</option>
              <option value="false">❌ Non</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea className="form-control" rows={2} placeholder="Description du produit..." value={form.description} onChange={e => set('description', e.target.value)} />
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" style={{ flex: 2 }} onClick={submit} disabled={loading}>
            {loading ? '⏳...' : produit?.id ? '💾 Sauvegarder' : '✅ Créer le produit'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MesProduitsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [produits, setProduits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | 'new' | produit object
  const [deleting, setDeleting] = useState(null);

  const fetchData = () => {
    produitAPI.getByVendeur(user.id).then(r => setProduits(r.data)).finally(() => setLoading(false));
  };
  useEffect(() => { fetchData(); }, []);

  const supprimer = async (id) => {
    if (!confirm('Désactiver ce produit ?')) return;
    setDeleting(id);
    try {
      await produitAPI.delete(id);
      addToast('Produit désactivé', 'info');
      fetchData();
    } catch { addToast('Erreur', 'error'); }
    setDeleting(null);
  };

  const categories = [...new Set(produits.map(p => p.categorie).filter(Boolean))];

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div className="page-container">
      <div className="header-row">
        <div className="page-header" style={{ margin: 0 }}>
          <h1 className="page-title">🍽️ Mes produits</h1>
          <p className="page-subtitle">{produits.length} produit(s) dans votre catalogue</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal('new')}>
          ➕ Ajouter un produit
        </button>
      </div>

      {produits.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🛒</div>
          <div className="empty-title">Aucun produit</div>
          <div className="empty-desc">Ajoutez vos premiers produits pour que les clients puissent commander !</div>
          <button className="btn btn-primary" onClick={() => setModal('new')}>➕ Créer mon premier produit</button>
        </div>
      ) : (
        <>
          {categories.map(cat => (
            <div key={cat} className="mb-24">
              <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--gray-600)', textTransform: 'uppercase', letterSpacing: 1 }}>{cat}</h2>
              <div className="table-container card">
                <table>
                  <thead>
                    <tr><th>Produit</th><th>Description</th><th>Prix</th><th>Dispo</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {produits.filter(p => p.categorie === cat).map(p => (
                      <tr key={p.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ fontSize: 28 }}>{p.image || '🍽️'}</span>
                            <span style={{ fontWeight: 600 }}>{p.nom}</span>
                          </div>
                        </td>
                        <td style={{ color: 'var(--gray-500)', fontSize: 13, maxWidth: 200 }}>{p.description}</td>
                        <td><span style={{ fontWeight: 700, color: 'var(--primary)', fontSize: 16 }}>{parseFloat(p.prix).toFixed(2)}€</span></td>
                        <td>
                          <span className={`badge ${p.disponible ? 'badge-LIVREE' : 'badge-ANNULEE'}`}>
                            {p.disponible ? '✅ Oui' : '❌ Non'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => setModal(p)}>✏️</button>
                            <button className="btn btn-danger btn-sm" onClick={() => supprimer(p.id)} disabled={deleting === p.id}>🗑️</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {/* Produits sans catégorie */}
          {produits.filter(p => !p.categorie).length > 0 && (
            <div className="table-container card">
              <table>
                <thead><tr><th>Produit</th><th>Prix</th><th>Dispo</th><th>Actions</th></tr></thead>
                <tbody>
                  {produits.filter(p => !p.categorie).map(p => (
                    <tr key={p.id}>
                      <td><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ fontSize: 28 }}>{p.image}</span><span style={{ fontWeight: 600 }}>{p.nom}</span></div></td>
                      <td><span style={{ fontWeight: 700, color: 'var(--primary)' }}>{parseFloat(p.prix).toFixed(2)}€</span></td>
                      <td><span className={`badge ${p.disponible ? 'badge-LIVREE' : 'badge-ANNULEE'}`}>{p.disponible ? '✅' : '❌'}</span></td>
                      <td><div style={{ display: 'flex', gap: 6 }}><button className="btn btn-secondary btn-sm" onClick={() => setModal(p)}>✏️</button><button className="btn btn-danger btn-sm" onClick={() => supprimer(p.id)}>🗑️</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {modal && (
        <ProductModal
          produit={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSave={fetchData}
        />
      )}
    </div>
  );
}
