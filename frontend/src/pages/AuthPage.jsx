import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ROLES = [
  { value: 'CLIENT', label: 'Client', emoji: '🛍️', desc: 'Commander des repas' },
  { value: 'LIVREUR', label: 'Livreur', emoji: '🚴', desc: 'Livrer des commandes' },
  { value: 'VENDEUR', label: 'Vendeur', emoji: '🏪', desc: 'Gérer mon restaurant' },
];

const VENDORS_TYPES = ['RESTAURANT', 'GROCERY', 'PHARMACIE', 'AUTRE'];

export default function AuthPage() {
  const [tab, setTab] = useState('login');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    email: '', motDePasse: '', nom: '', role: 'CLIENT',
    vehicule: '', adresseDefaut: '', adresseVendeur: '', typeVendeur: 'RESTAURANT', descriptionVendeur: ''
  });
  const { login, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const DEMO_ACCOUNTS = [
    { label: '👤 Admin', email: 'admin@delivio.com', motDePasse: 'password123' },
    { label: '🛍️ Client', email: 'alice@delivio.com', motDePasse: 'password123' },
    { label: '🚴 Livreur', email: 'bob@delivio.com', motDePasse: 'password123' },
    { label: '🍕 Pizza Roma', email: 'pizzaroma@delivio.com', motDePasse: 'password123' },
    { label: '🍣 Sushi Tokyo', email: 'sushitokyo@delivio.com', motDePasse: 'password123' },
  ];

const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email, form.motDePasse);
      addToast(`Bienvenue ${user.nom} !`, 'success');
      setTimeout(() => { window.location.href = '/'; }, 100);
    } catch (err) {
      addToast(err.response?.data?.error || 'Erreur de connexion', 'error');
    } finally { setLoading(false); }
  };

const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await register(form);
      addToast(`Compte créé ! Bienvenue ${user.nom} !`, 'success');
      setTimeout(() => { window.location.href = '/'; }, 100);
    } catch (err) {
      addToast(err.response?.data?.error || 'Erreur inscription', 'error');
    } finally { setLoading(false); }
  };

const quickLogin = async (email, pwd) => {
    setLoading(true);
    try {
      const user = await login(email, pwd);
      addToast(`Connecté en tant que ${user.nom}`, 'success');
      setTimeout(() => { window.location.href = '/'; }, 100);
    } catch { addToast('Erreur connexion rapide', 'error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="emoji">🛵</div>
          <h1>Delivio</h1>
          <p>Marketplace de livraison</p>
        </div>

        <div className="auth-tabs">
          <button className={`auth-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>Connexion</button>
          <button className={`auth-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => setTab('register')}>Inscription</button>
        </div>

        {tab === 'login' ? (
          <>
            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-control" type="email" placeholder="email@example.com" value={form.email} onChange={e => set('email', e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Mot de passe</label>
                <input className="form-control" type="password" placeholder="••••••••" value={form.motDePasse} onChange={e => set('motDePasse', e.target.value)} required />
              </div>
              <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
                {loading ? '⏳ Connexion...' : '🔑 Se connecter'}
              </button>
            </form>

            <div className="divider" />
            <p style={{ fontSize: 12, color: 'var(--gray-400)', marginBottom: 10, textAlign: 'center' }}>Comptes démo :</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DEMO_ACCOUNTS.map(a => (
                <button key={a.email} className="btn btn-secondary btn-sm" style={{ fontSize: 12 }} onClick={() => quickLogin(a.email, a.motDePasse)} disabled={loading}>
                  {a.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label className="form-label">Type de compte</label>
              <div className="auth-role-select">
                {ROLES.map(r => (
                  <div key={r.value} className={`role-option ${form.role === r.value ? 'selected' : ''}`} onClick={() => set('role', r.value)}>
                    <span className="role-emoji">{r.emoji}</span>
                    <div className="role-name">{r.label}</div>
                    <div style={{ fontSize: 10, color: 'var(--gray-400)', marginTop: 2 }}>{r.desc}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Nom</label>
                <input className="form-control" placeholder="Votre nom" value={form.nom} onChange={e => set('nom', e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-control" type="email" placeholder="email@example.com" value={form.email} onChange={e => set('email', e.target.value)} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Mot de passe</label>
              <input className="form-control" type="password" placeholder="Min. 6 caractères" value={form.motDePasse} onChange={e => set('motDePasse', e.target.value)} required minLength={6} />
            </div>

            {form.role === 'CLIENT' && (
              <div className="form-group">
                <label className="form-label">Adresse de livraison</label>
                <input className="form-control" placeholder="12 Rue de la Paix, Paris" value={form.adresseDefaut} onChange={e => set('adresseDefaut', e.target.value)} />
              </div>
            )}

            {form.role === 'LIVREUR' && (
              <div className="form-group">
                <label className="form-label">Véhicule</label>
                <select className="form-control" value={form.vehicule} onChange={e => set('vehicule', e.target.value)}>
                  <option value="">Choisir...</option>
                  <option>Scooter</option>
                  <option>Vélo électrique</option>
                  <option>Voiture</option>
                  <option>Vélo</option>
                </select>
              </div>
            )}

            {form.role === 'VENDEUR' && (
              <>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Type</label>
                    <select className="form-control" value={form.typeVendeur} onChange={e => set('typeVendeur', e.target.value)}>
                      {VENDORS_TYPES.map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Adresse</label>
                    <input className="form-control" placeholder="Adresse de votre établissement" value={form.adresseVendeur} onChange={e => set('adresseVendeur', e.target.value)} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <input className="form-control" placeholder="Décrivez votre établissement" value={form.descriptionVendeur} onChange={e => set('descriptionVendeur', e.target.value)} />
                </div>
              </>
            )}

            <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? '⏳ Création...' : '🚀 Créer mon compte'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
