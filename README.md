# 🛵 DELIVIO — Marketplace de Livraison

Plateforme de type **Uber Eats / Glovo** avec architecture microservices.

## 🚀 Démarrage rapide

```bash
# Cloner et démarrer (Docker requis)
chmod +x start.sh
./start.sh
```

Puis ouvrir : **http://localhost:5173**

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                      │
│                   http://localhost:5173                  │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│                   API GATEWAY                            │
│                  http://localhost:3000                   │
└──────┬──────┬──────┬──────┬──────────────────────────── ┘
       │      │      │      │
  ┌────▼──┐ ┌─▼───┐ ┌▼────┐ ┌▼──────┐ ┌────────────┐
  │Users  │ │Order│ │Deliv│ │Track  │ │Notif       │
  │:3001  │ │:3002│ │:3003│ │:3004  │ │:3005       │
  └────┬──┘ └──┬──┘ └──┬──┘ └──┬────┘ └─────┬──────┘
       │       │        │       │             │
  ┌────▼───────▼────────▼───────▼─────────────▼──────┐
  │              PostgreSQL + Redis                    │
  └────────────────────────────────────────────────────┘
```

## 🧩 Modèle métier

| Rôle | Fonctionnalités |
|------|----------------|
| 🛍️ **Client** | Voir vendeurs → Voir produits → Commander → Suivre |
| 🏪 **Vendeur** | Gérer catalogue → Confirmer commandes |
| 🚴 **Livreur** | Accepter missions → Partager GPS → Terminer |
| ⚙️ **Admin** | Gérer utilisateurs → Assigner livreurs |

## 📦 Services

| Service | Port | Responsabilité |
|---------|------|----------------|
| api-gateway | 3000 | Routage, CORS, logging |
| user-service | 3001 | Auth, utilisateurs, vendeurs |
| order-service | 3002 | **Produits** + commandes |
| delivery-service | 3003 | Livraisons, assignation |
| tracking-service | 3004 | GPS (Redis cache + PostgreSQL) |
| notification-service | 3005 | Notifications temps réel |

## 👥 Comptes démo

| Rôle | Email | Mot de passe |
|------|-------|-------------|
| Admin | admin@delivio.com | password123 |
| Client | alice@delivio.com | password123 |
| Client | sophie@delivio.com | password123 |
| Livreur | bob@delivio.com | password123 |
| Livreur | carlos@delivio.com | password123 |
| Vendeur (Pizza) | pizzaroma@delivio.com | password123 |
| Vendeur (Sushi) | sushitokyo@delivio.com | password123 |
| Vendeur (Burger) | burger@delivio.com | password123 |

## 📊 Flux complet d'une commande

```
Client → choisit Vendeur
       → voit Produits du vendeur
       → ajoute au panier
       → passe Commande (ArticleCommande créés)
       → Vendeur confirme → met EN_PREPARATION → prêt
       → Livraison créée automatiquement
       → Livreur accepte la mission
       → Livreur partage position GPS (TrackingGPS)
       → Client suit en temps réel
       → Livreur termine → LIVREE
       → Notifications à chaque étape
```

## 🛠️ Commandes utiles

```bash
# Démarrer
docker compose up --build -d

# Logs d'un service
docker compose logs -f user-service
docker compose logs -f order-service

# Arrêter
docker compose down

# Reset base de données
docker compose down -v && docker compose up --build -d

# Accès direct aux services
curl http://localhost:3001/health   # user-service
curl http://localhost:3002/health   # order-service
curl http://localhost:3000/health   # api-gateway
```

## 📡 API Reference

```
POST /api/auth/login          → Connexion
POST /api/auth/register       → Inscription

GET  /api/vendeurs            → Liste vendeurs
GET  /api/produits/vendeur/:id → Produits d'un vendeur
POST /api/produits            → Créer produit (VENDEUR)

POST /api/commandes           → Créer commande (CLIENT)
GET  /api/commandes/mes-commandes → Mes commandes
PUT  /api/commandes/:id/statut    → Changer statut

GET  /api/livraisons/disponibles  → Missions (LIVREUR)
POST /api/livraisons/:id/accepter → Accepter (LIVREUR)
PUT  /api/livraisons/:id/terminer → Terminer (LIVREUR)

POST /api/tracking/:id/position   → GPS position
GET  /api/tracking/:id/position   → Dernière position

GET  /api/notifications           → Mes notifications
```
