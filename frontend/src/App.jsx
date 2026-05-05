import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import VendeursPage from './pages/VendeursPage';
import VendeurDetailPage from './pages/VendeurDetailPage';
import MesCommandesPage from './pages/MesCommandesPage';
import LivraisonsDisponiblesPage, { MesLivraisonsPage } from './pages/LivraisonsPage';
import MesProduitsPage from './pages/MesProduitsPage';
import CommandesVendeurPage from './pages/CommandesVendeurPage';
import { AdminUsersPage, AdminCommandesPage, AdminLivraisonsPage } from './pages/AdminPages';
import ProfilPage from './pages/ProfilPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function AppLayout() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="layout">
      <Navbar />
      <div className="app-container">
        <Sidebar />
        <div className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            {/* Client */}
            <Route path="/vendeurs" element={<ProtectedRoute roles={['CLIENT']}><VendeursPage /></ProtectedRoute>} />
            <Route path="/vendeur/:id" element={<ProtectedRoute roles={['CLIENT']}><VendeurDetailPage /></ProtectedRoute>} />
            <Route path="/mes-commandes" element={<ProtectedRoute roles={['CLIENT']}><MesCommandesPage /></ProtectedRoute>} />
            {/* Livreur */}
            <Route path="/livraisons-disponibles" element={<ProtectedRoute roles={['LIVREUR']}><LivraisonsDisponiblesPage /></ProtectedRoute>} />
            <Route path="/mes-livraisons" element={<ProtectedRoute roles={['LIVREUR']}><MesLivraisonsPage /></ProtectedRoute>} />
            {/* Vendeur */}
            <Route path="/mes-produits" element={<ProtectedRoute roles={['VENDEUR']}><MesProduitsPage /></ProtectedRoute>} />
            <Route path="/commandes-vendeur" element={<ProtectedRoute roles={['VENDEUR']}><CommandesVendeurPage /></ProtectedRoute>} />
            {/* Admin */}
            <Route path="/admin/users" element={<ProtectedRoute roles={['ADMIN']}><AdminUsersPage /></ProtectedRoute>} />
            <Route path="/admin/commandes" element={<ProtectedRoute roles={['ADMIN']}><AdminCommandesPage /></ProtectedRoute>} />
            <Route path="/admin/livraisons" element={<ProtectedRoute roles={['ADMIN']}><AdminLivraisonsPage /></ProtectedRoute>} />
            {/* Shared */}
            <Route path="/profil" element={<ProtectedRoute><ProfilPage /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<PublicRoute><AuthPage /></PublicRoute>} />
            <Route path="/*" element={<PrivateRoute><AppLayout /></PrivateRoute>} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
