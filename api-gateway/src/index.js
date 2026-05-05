const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');

const app = express();
app.use(morgan('combined'));
app.use(cors({
  origin: '*',
  methods: ['GET','POST','PUT','DELETE','PATCH','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization']
}));


const JWT_SECRET = process.env.JWT_SECRET || 'delivio_secret';

const SERVICES = {
  USER: process.env.USER_SERVICE_URL || 'http://user-service:3001',
  ORDER: process.env.ORDER_SERVICE_URL || 'http://order-service:3002',
  DELIVERY: process.env.DELIVERY_SERVICE_URL || 'http://delivery-service:3003',
  TRACKING: process.env.TRACKING_SERVICE_URL || 'http://tracking-service:3004',
  NOTIFICATION: process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:3005',
};

// ─── Health ──────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'api-gateway', timestamp: new Date().toISOString(), services: SERVICES });
});

// ─── Auth middleware (optional - logs user) ──────────────────
const logUser = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch {}
  }
  next();
};
app.use(logUser);

// ─── Proxy options factory ───────────────────────────────────
const proxy = (target, pathRewrite = {}) => createProxyMiddleware({
  target,
  changeOrigin: true,
  pathRewrite,
  on: {
    error: (err, req, res) => {
      console.error(`Proxy error to ${target}:`, err.message);
      res.status(503).json({ error: `Service indisponible`, target });
    }
  }
});

// ─── Routes ─────────────────────────────────────────────────
// Auth & Users
app.use('/api/auth', proxy(SERVICES.USER, { '^/api/auth': '/auth' }));
app.use('/api/users', proxy(SERVICES.USER, { '^/api/users': '/users' }));
app.use('/api/vendeurs', proxy(SERVICES.USER, { '^/api/vendeurs': '/vendeurs' }));
app.use('/api/livreurs', proxy(SERVICES.USER, { '^/api/livreurs': '/livreurs' }));
app.use('/api/admin/users', proxy(SERVICES.USER, { '^/api/admin/users': '/admin/users' }));

// Orders & Products
app.use('/api/commandes', proxy(SERVICES.ORDER, { '^/api/commandes': '/commandes' }));
app.use('/api/produits', proxy(SERVICES.ORDER, { '^/api/produits': '/produits' }));

// Delivery
app.use('/api/livraisons', proxy(SERVICES.DELIVERY, { '^/api/livraisons': '/livraisons' }));

// Tracking
app.use('/api/tracking', proxy(SERVICES.TRACKING, { '^/api/tracking': '/tracking' }));

// Notifications
app.use('/api/notifications', proxy(SERVICES.NOTIFICATION, { '^/api/notifications': '/notifications' }));

// ─── 404 ─────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée', path: req.path });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🌐 API Gateway running on port ${PORT}`);
  console.log('Services:', SERVICES);
});
