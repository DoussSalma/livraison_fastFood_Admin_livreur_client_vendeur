import axios from 'axios';

//const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_URL = import.meta.env.VITE_API_URL || '';

const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  err => {
    api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      const url = err.config?.url || '';
      const isAuthRoute = url.includes('/auth/login') || url.includes('/auth/register');
      if (!isAuthRoute) {
        const token = localStorage.getItem('token');
        if (!token) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/users/me'),
  updateMe: (data) => api.put('/users/me', data),
};

// Vendeurs
export const vendeurAPI = {
  getAll: () => api.get('/vendeurs'),
  getById: (id) => api.get(`/vendeurs/${id}`),
};

// Produits
export const produitAPI = {
  getByVendeur: (vendeurId) => api.get(`/produits/vendeur/${vendeurId}`),
  getAll: () => api.get('/produits'),
  create: (data) => api.post('/produits', data),
  update: (id, data) => api.put(`/produits/${id}`, data),
  delete: (id) => api.delete(`/produits/${id}`),
};

// Commandes
export const commandeAPI = {
  create: (data) => api.post('/commandes', data),
  getMes: () => api.get('/commandes/mes-commandes'),
  getVendeur: () => api.get('/commandes/vendeur'),
  getAll: () => api.get('/commandes'),
  getById: (id) => api.get(`/commandes/${id}`),
  changeStatut: (id, statut) => api.put(`/commandes/${id}/statut`, { statut }),
};

// Livraisons
export const livraisonAPI = {
  getDisponibles: () => api.get('/livraisons/disponibles'),
  getMes: () => api.get('/livraisons/mes-livraisons'),
  getAll: () => api.get('/livraisons'),
  getByCommande: (commandeId) => api.get(`/livraisons/commande/${commandeId}`),
  accepter: (id) => api.post(`/livraisons/${id}/accepter`),
  terminer: (id) => api.put(`/livraisons/${id}/terminer`),
  assigner: (id, livreurId) => api.put(`/livraisons/${id}/assigner`, { livreurId }),
  creer: (commandeId) => api.post('/livraisons', { commandeId }),
};

// Tracking
export const trackingAPI = {
  sendPosition: (livraisonId, data) => api.post(`/tracking/${livraisonId}/position`, data),
  getPosition: (livraisonId) => api.get(`/tracking/${livraisonId}/position`),
};

// Notifications
export const notifAPI = {
  getAll: () => api.get('/notifications'),
  getCount: () => api.get('/notifications/unread-count'),
  markRead: (id) => api.put(`/notifications/${id}/lu`),
  markAllRead: () => api.put('/notifications/mark-all-read'),
};

// Admin
export const adminAPI = {
  getUsers: () => api.get('/admin/users'),
  toggleUser: (id, actif) => api.put(`/admin/users/${id}/status`, { actif }),
  getLivreurs: () => api.get('/livreurs/disponibles'),
};
