import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = {
  CLIENT: [
    { path: '/', label: 'Accueil', emoji: '🏠' },
    { path: '/vendeurs', label: 'Restaurants', emoji: '🏪' },
    { path: '/mes-commandes', label: 'Mes commandes', emoji: '📋' },
    { path: '/profil', label: 'Mon profil', emoji: '👤' },
  ],
  LIVREUR: [
    { path: '/', label: 'Tableau de bord', emoji: '🏠' },
    { path: '/livraisons-disponibles', label: 'Missions disponibles', emoji: '📦' },
    { path: '/mes-livraisons', label: 'Mes livraisons', emoji: '🚴' },
    { path: '/profil', label: 'Mon profil', emoji: '👤' },
  ],
  VENDEUR: [
    { path: '/', label: 'Tableau de bord', emoji: '🏠' },
    { path: '/mes-produits', label: 'Mes produits', emoji: '🍽️' },
    { path: '/commandes-vendeur', label: 'Commandes reçues', emoji: '🛎️' },
    { path: '/profil', label: 'Mon profil', emoji: '👤' },
  ],
  ADMIN: [
    { path: '/', label: 'Tableau de bord', emoji: '🏠' },
    { path: '/admin/users', label: 'Utilisateurs', emoji: '👥' },
    { path: '/admin/commandes', label: 'Commandes', emoji: '📋' },
    { path: '/admin/livraisons', label: 'Livraisons', emoji: '🚚' },
    { path: '/profil', label: 'Mon profil', emoji: '👤' },
  ],
};

export default function Sidebar() {
  const { user } = useAuth();
  if (!user) return null;
  const links = NAV_LINKS[user.role] || [];

  return (
    <div className="sidebar">
      <div className="sidebar-section">
        <div className="sidebar-label">Navigation</div>
        {links.map(link => (
          <NavLink key={link.path} to={link.path} end={link.path === '/'} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <span style={{ fontSize: 18 }}>{link.emoji}</span>
            <span>{link.label}</span>
          </NavLink>
        ))}
      </div>
    </div>
  );
}
