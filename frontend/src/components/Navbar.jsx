import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { notifAPI } from '../services/api';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [notifCount, setNotifCount] = useState(0);
  const [notifs, setNotifs] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const notifRef = useRef();

  useEffect(() => {
    if (!user) return;
    const fetchCount = async () => {
      try {
        const res = await notifAPI.getCount();
        setNotifCount(res.data.count);
      } catch {}
    };
    fetchCount();
    const interval = setInterval(fetchCount, 15000);
    return () => clearInterval(interval);
  }, [user]);

  const openNotifs = async () => {
    setShowNotifs(!showNotifs);
    if (!showNotifs) {
      try {
        const res = await notifAPI.getAll();
        setNotifs(res.data);
        setNotifCount(0);
        await notifAPI.markAllRead();
      } catch {}
    }
  };

  useEffect(() => {
    const handler = (e) => { if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const roleColors = { CLIENT: '#4299E1', LIVREUR: '#48BB78', VENDEUR: '#ED8936', ADMIN: '#9F7AEA' };
  const roleEmojis = { CLIENT: '🛍️', LIVREUR: '🚴', VENDEUR: '🏪', ADMIN: '⚙️' };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        <span style={{ fontSize: 28 }}>🛵</span>
        <div>
          <div className="logo-text">Delivio</div>
          <div className="logo-sub">Marketplace</div>
        </div>
      </Link>

      <div className="navbar-actions">
        {user && (
          <>
            {/* Notifications */}
            <div style={{ position: 'relative' }} ref={notifRef}>
              <button onClick={openNotifs} style={{ position: 'relative', background: 'var(--gray-100)', border: 'none', width: 40, height: 40, borderRadius: '50%', cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                🔔
                {notifCount > 0 && (
                  <span className="notif-badge" style={{ position: 'absolute', top: -4, right: -4 }}>{notifCount > 9 ? '9+' : notifCount}</span>
                )}
              </button>
              {showNotifs && (
                <div className="notif-dropdown">
                  <div style={{ padding: '12px 16px', fontWeight: 700, fontSize: 14, borderBottom: '1px solid var(--gray-200)' }}>Notifications</div>
                  {notifs.length === 0 ? (
                    <div style={{ padding: 20, textAlign: 'center', color: 'var(--gray-400)', fontSize: 13 }}>Aucune notification</div>
                  ) : notifs.slice(0, 10).map(n => (
                    <div key={n.id} className={`notif-item ${!n.lu ? 'unread' : ''}`}>
                      <div className="notif-message">{n.message}</div>
                      <div className="notif-time">{new Date(n.date_creation).toLocaleString('fr-FR')}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* User menu */}
            <div style={{ position: 'relative' }}>
              <div className="navbar-user" onClick={() => setShowMenu(!showMenu)}>
                <div className="user-avatar">{roleEmojis[user.role] || '👤'}</div>
                <div className="user-info">
                  <div className="user-name">{user.nom}</div>
                  <div className="user-role" style={{ color: roleColors[user.role] }}>{user.role}</div>
                </div>
                <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>▼</span>
              </div>
              {showMenu && (
                <div style={{ position: 'absolute', top: '100%', right: 0, background: 'white', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', padding: 8, minWidth: 180, boxShadow: 'var(--shadow-lg)', zIndex: 300, marginTop: 8 }}>
                  <Link to="/profil" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', textDecoration: 'none', color: 'var(--gray-700)', borderRadius: 6, fontSize: 14 }} onClick={() => setShowMenu(false)}>👤 Mon profil</Link>
                  <div style={{ height: 1, background: 'var(--gray-100)', margin: '4px 0' }} />
                  <button onClick={() => { logout(); setShowMenu(false); }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'none', border: 'none', color: 'var(--danger)', borderRadius: 6, fontSize: 14, cursor: 'pointer', width: '100%' }}>
                    🚪 Déconnexion
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </nav>
  );
}
