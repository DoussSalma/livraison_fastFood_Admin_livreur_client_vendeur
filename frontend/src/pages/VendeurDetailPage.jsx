import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { vendeurAPI, produitAPI, commandeAPI, livraisonAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function VendeurDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [vendeur, setVendeur] = useState(null);
  const [produits, setProduits] = useState([]);
  const [panier, setPanier] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [showOrder, setShowOrder] = useState(false);
  const [adresse, setAdresse] = useState(user?.adresse_defaut || '');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [ordering, setOrdering] = useState(false);
  const [activeCategorie, setActiveCategorie] = useState('');

  useEffect(() => {
    Promise.all([vendeurAPI.getById(id), produitAPI.getByVendeur(id)])
      .then(([v, p]) => { setVendeur(v.data); setProduits(p.data); })
      .finally(() => setLoading(false));
  }, [id]);

  const categories = [...new Set(produits.map(p => p.categorie).filter(Boolean))];

  const filteredProduits = activeCategorie
    ? produits.filter(p => p.categorie === activeCategorie)
    : produits;

  const addToCart = (produit) => {
    setPanier(prev => {
      const existing = prev.find(i => i.id === produit.id);
      if (existing) return prev.map(i => i.id === produit.id ? { ...i, quantite: i.quantite + 1 } : i);
      return [...prev, { ...produit, quantite: 1 }];
    });
    addToast(`${produit.nom} ajouté au panier`, 'success');
  };

  const updateQty = (id, delta) => {
    setPanier(prev => {
      const updated = prev.map(i => i.id === id ? { ...i, quantite: i.quantite + delta } : i).filter(i => i.quantite > 0);
      return updated;
    });
  };

  const totalItems = panier.reduce((s, i) => s + i.quantite, 0);
  const totalPrice = panier.reduce((s, i) => s + i.prix * i.quantite, 0);

  const passerCommande = async () => {
    if (!adresse) return addToast('Veuillez saisir une adresse de livraison', 'error');
    setOrdering(true);
    try {
      const articles = panier.map(i => ({ produitId: i.id, quantite: i.quantite }));
      const res = await commandeAPI.create({ vendeurId: id, adresseLivraison: adresse, articles, noteClient: note });
      const commande = res.data;
      // Auto-create livraison
      try { await livraisonAPI.creer(commande.id); } catch {}
      addToast('🎉 Commande passée avec succès !', 'success');
      setPanier([]);
      setShowCart(false);
      setShowOrder(false);
      navigate('/mes-commandes');
    } catch (err) {
      addToast(err.response?.data?.error || 'Erreur lors de la commande', 'error');
    } finally { setOrdering(false); }
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (!vendeur) return <div className="empty-state"><div className="empty-title">Vendeur non trouvé</div></div>;

  return (
    <div className="page-container">
      {/* Header vendeur */}
      <div className="card mb-24">
        <div style={{ height: 140, background: 'linear-gradient(135deg, #FF6B35, #f7c948)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 80 }}>
          {vendeur.image || '🏪'}
        </div>
        <div className="card-body">
          <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--gray-800)' }}>{vendeur.nom}</h1>
              <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                <span className="vendor-type">{vendeur.type}</span>
                {vendeur.note && <span className="vendor-rating">⭐ {parseFloat(vendeur.note).toFixed(1)}</span>}
                {vendeur.adresse && <span style={{ fontSize: 13, color: 'var(--gray-400)' }}>📍 {vendeur.adresse}</span>}
              </div>
              {vendeur.description && <p style={{ color: 'var(--gray-500)', fontSize: 14, marginTop: 8 }}>{vendeur.description}</p>}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, color: 'var(--gray-400)' }}>🕐 Livraison estimée</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--primary)' }}>20-35 min</div>
            </div>
          </div>
        </div>
      </div>

      {/* Catégories */}
      {categories.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          <button
            className={`btn btn-sm ${!activeCategorie ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveCategorie('')}
          >Tout</button>
          {categories.map(c => (
            <button
              key={c}
              className={`btn btn-sm ${activeCategorie === c ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveCategorie(c)}
            >{c}</button>
          ))}
        </div>
      )}

      {/* Produits */}
      {filteredProduits.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🍽️</div>
          <div className="empty-title">Aucun produit disponible</div>
        </div>
      ) : (
        <div className="products-grid">
          {filteredProduits.map(p => {
            const inCart = panier.find(i => i.id === p.id);
            return (
              <div key={p.id} className="product-card">
                <div className="product-image">{p.image || '🍽️'}</div>
                <div className="product-details">
                  <div className="product-name">{p.nom}</div>
                  {p.description && <div className="product-desc">{p.description}</div>}
                  <div className="product-footer">
                    <span className="product-price">{parseFloat(p.prix).toFixed(2)}€</span>
                    <span className="product-category">{p.categorie}</span>
                  </div>
                  {inCart ? (
                    <div className="cart-item-qty" style={{ marginTop: 10, justifyContent: 'center' }}>
                      <button className="qty-btn" onClick={() => updateQty(p.id, -1)}>−</button>
                      <span style={{ fontWeight: 700, minWidth: 20, textAlign: 'center' }}>{inCart.quantite}</span>
                      <button className="qty-btn" onClick={() => updateQty(p.id, +1)}>+</button>
                    </div>
                  ) : (
                    <button className="btn btn-primary btn-sm btn-block" style={{ marginTop: 10 }} onClick={() => addToCart(p)}>
                      + Ajouter
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cart FAB */}
      {totalItems > 0 && (
        <div className="cart-container">
          <button className="cart-btn" onClick={() => setShowCart(true)}>
            🛒 Voir le panier
            <span className="cart-count">{totalItems}</span>
            <span style={{ fontWeight: 800 }}>{totalPrice.toFixed(2)}€</span>
          </button>
        </div>
      )}

      {/* Cart Modal */}
      {showCart && (
        <div className="modal-overlay" onClick={() => setShowCart(false)}>
          <div className="cart-panel" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">🛒 Mon panier</div>
              <button className="modal-close" onClick={() => setShowCart(false)}>✕</button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 16 }}>{vendeur.nom}</div>

            {panier.map(item => (
              <div key={item.id} className="cart-item">
                <span style={{ fontSize: 28 }}>{item.image || '🍽️'}</span>
                <div className="cart-item-info">
                  <div className="cart-item-name">{item.nom}</div>
                  <div className="cart-item-price">{parseFloat(item.prix).toFixed(2)}€ / unité</div>
                </div>
                <div className="cart-item-qty">
                  <button className="qty-btn" onClick={() => updateQty(item.id, -1)}>−</button>
                  <span style={{ fontWeight: 700 }}>{item.quantite}</span>
                  <button className="qty-btn" onClick={() => updateQty(item.id, +1)}>+</button>
                </div>
                <span style={{ fontWeight: 700, color: 'var(--primary)', minWidth: 60, textAlign: 'right' }}>
                  {(item.prix * item.quantite).toFixed(2)}€
                </span>
              </div>
            ))}

            <div className="cart-summary">
              <div className="cart-total">
                <span>Total</span>
                <span style={{ color: 'var(--primary)' }}>{totalPrice.toFixed(2)}€</span>
              </div>
              <button className="btn btn-primary btn-block btn-lg" onClick={() => { setShowCart(false); setShowOrder(true); }}>
                Commander →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Modal */}
      {showOrder && (
        <div className="modal-overlay center" onClick={() => setShowOrder(false)}>
          <div className="modal center-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">📋 Confirmer la commande</div>
              <button className="modal-close" onClick={() => setShowOrder(false)}>✕</button>
            </div>

            <div className="form-group">
              <label className="form-label">Adresse de livraison *</label>
              <input className="form-control" placeholder="Votre adresse complète" value={adresse} onChange={e => setAdresse(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Note pour le restaurant</label>
              <textarea className="form-control" placeholder="Allergies, préférences..." value={note} onChange={e => setNote(e.target.value)} rows={2} />
            </div>

            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-body" style={{ padding: 14 }}>
                {panier.map(item => (
                  <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                    <span>{item.nom} × {item.quantite}</span>
                    <span style={{ fontWeight: 600 }}>{(item.prix * item.quantite).toFixed(2)}€</span>
                  </div>
                ))}
                <div className="divider" />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 16 }}>
                  <span>Total</span>
                  <span style={{ color: 'var(--primary)' }}>{totalPrice.toFixed(2)}€</span>
                </div>
              </div>
            </div>

            <button className="btn btn-primary btn-block btn-lg" onClick={passerCommande} disabled={ordering}>
              {ordering ? '⏳ Envoi en cours...' : '✅ Confirmer et commander'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
