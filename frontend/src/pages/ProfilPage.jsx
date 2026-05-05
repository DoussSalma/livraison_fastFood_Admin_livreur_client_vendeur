import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

const ROLE_INFO = {
  CLIENT: { emoji: '🛍️', label: 'Client', color: '#4299E1' },
  LIVREUR: { emoji: '🚴', label: 'Livreur', color: '#48BB78' },
  VENDEUR: { emoji: '🏪', label: 'Vendeur', color: '#ED8936' },
  ADMIN: { emoji: '⚙️', label: 'Administrateur', color: '#9F7AEA' },
};

export default function ProfilPage() {
  const { user, logout } = useAuth();
  const { addToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    nom: user?.nom || '',
    adresseDefaut: user?.adresse_defaut || '',
    vehicule: user?.vehicule || '',
    disponible: user?.disponible ?? false,
    adresseVendeur: user?.adresse_vendeur || '',
    typeVendeur: user?.type_vendeur || '',
    descriptionVendeur: user?.description_vendeur || '',
  });

  const roleInfo = ROLE_INFO[user?.role] || {};

  const save = async () => {
    setSaving(true);
    try {
      await authAPI.updateMe(form);
      addToast('✅ Profil mis à jour !', 'success');
      setEditing(false);
    } catch (err) {
      addToast(err.response?.data?.error || 'Erreur', 'error');
    }
    setSaving(false);
  };

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="page-container" style={{ maxWidth: 600, margin: '0 auto' }}>
      <div className="page-header">
        <h1 className="page-title">👤 Mon profil</h1>
      </div>

      {/* Profile card */}
      <div className="card mb-24">
        <div style={{ background: `linear-gradient(135deg, ${roleInfo.color}22, ${roleInfo.color}11)`, padding: 32, textAlign: 'center', borderBottom: '1px solid var(--gray-100)' }}>
          <div style={{ fontSize: 64, marginBottom: 12 }}>{roleInfo.emoji}</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--gray-800)' }}>{user?.nom}</div>
          <div style={{ display: 'inline-block', background: `${roleInfo.color}22`, color: roleInfo.color, padding: '4px 16px', borderRadius: 999, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
            {roleInfo.label}
          </div>
          <div style={{ fontSize: 13, color: 'var(--gray-400)', marginTop: 8 }}>{user?.email}</div>
        </div>

        <div className="card-body">
          {!editing ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Email</div>
                  <div style={{ fontWeight: 600 }}>{user?.email}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Membre depuis</div>
                  <div style={{ fontWeight: 600 }}>{user?.date_inscription ? new Date(user.date_inscription).toLocaleDateString('fr-FR') : '—'}</div>
                </div>

                {user?.role === 'CLIENT' && user?.adresse_defaut && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Adresse</div>
                    <div style={{ fontWeight: 600 }}>📍 {user.adresse_defaut}</div>
                  </div>
                )}

                {user?.role === 'LIVREUR' && (
                  <>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Véhicule</div>
                      <div style={{ fontWeight: 600 }}>{user.vehicule || '—'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Disponibilité</div>
                      <span className={`badge ${user.disponible ? 'badge-LIVREE' : 'badge-ANNULEE'}`}>{user.disponible ? '✅ Disponible' : '❌ Indisponible'}</span>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Note</div>
                      <div style={{ fontWeight: 600 }}>⭐ {parseFloat(user.note || 5).toFixed(1)}/5</div>
                    </div>
                  </>
                )}

                {user?.role === 'VENDEUR' && (
                  <>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Type</div>
                      <div style={{ fontWeight: 600 }}>{user.type_vendeur || '—'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Adresse</div>
                      <div style={{ fontWeight: 600 }}>📍 {user.adresse_vendeur || '—'}</div>
                    </div>
                    {user.description_vendeur && (
                      <div style={{ gridColumn: 'span 2' }}>
                        <div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>Description</div>
                        <div style={{ fontWeight: 600 }}>{user.description_vendeur}</div>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="divider" />
              <button className="btn btn-primary btn-block" onClick={() => setEditing(true)}>✏️ Modifier mon profil</button>
            </>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Nom complet</label>
                <input className="form-control" value={form.nom} onChange={e => set('nom', e.target.value)} />
              </div>

              {user?.role === 'CLIENT' && (
                <div className="form-group">
                  <label className="form-label">Adresse de livraison par défaut</label>
                  <input className="form-control" placeholder="Votre adresse" value={form.adresseDefaut} onChange={e => set('adresseDefaut', e.target.value)} />
                </div>
              )}

              {user?.role === 'LIVREUR' && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Véhicule</label>
                      <select className="form-control" value={form.vehicule} onChange={e => set('vehicule', e.target.value)}>
                        <option value="">Choisir...</option>
                        <option>Scooter</option><option>Vélo électrique</option><option>Voiture</option><option>Vélo</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Disponible</label>
                      <select className="form-control" value={form.disponible} onChange={e => set('disponible', e.target.value === 'true')}>
                        <option value="true">✅ Disponible</option>
                        <option value="false">❌ Indisponible</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {user?.role === 'VENDEUR' && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Type d'établissement</label>
                      <select className="form-control" value={form.typeVendeur} onChange={e => set('typeVendeur', e.target.value)}>
                        <option>RESTAURANT</option><option>GROCERY</option><option>PHARMACIE</option><option>AUTRE</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Adresse</label>
                      <input className="form-control" value={form.adresseVendeur} onChange={e => set('adresseVendeur', e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea className="form-control" rows={2} value={form.descriptionVendeur} onChange={e => set('descriptionVendeur', e.target.value)} />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditing(false)}>Annuler</button>
                <button className="btn btn-primary" style={{ flex: 2 }} onClick={save} disabled={saving}>
                  {saving ? '⏳...' : '💾 Sauvegarder'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <button className="btn btn-danger btn-block" onClick={logout}>🚪 Déconnexion</button>
    </div>
  );
}
