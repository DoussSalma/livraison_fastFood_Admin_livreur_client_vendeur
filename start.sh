#!/bin/bash
# ═══════════════════════════════════════════════════════════
#  DELIVIO - Script de démarrage
# ═══════════════════════════════════════════════════════════

set -e

echo ""
echo "🛵  DELIVIO - Marketplace de livraison"
echo "══════════════════════════════════════"
echo ""

# Check Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker n'est pas installé."
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null 2>&1; then
    echo "❌ Docker Compose n'est pas installé."
    exit 1
fi

# Use docker compose v2 if available, fallback to v1
COMPOSE_CMD="docker compose"
if ! docker compose version &> /dev/null 2>&1; then
    COMPOSE_CMD="docker-compose"
fi

echo "📦 Construction et démarrage des conteneurs..."
echo ""

$COMPOSE_CMD up --build -d

echo ""
echo "⏳ Attente que les services soient prêts (60s)..."
sleep 60

echo ""
echo "✅ DELIVIO est prêt !"
echo ""
echo "═══════════════════════════════════════════════════════"
echo "  🌐 Application  →  http://localhost:5173"
echo "  🔌 API Gateway  →  http://localhost:3000"
echo "═══════════════════════════════════════════════════════"
echo ""
echo "  Comptes de démonstration (mot de passe: password123)"
echo "  ─────────────────────────────────────────────────────"
echo "  👤 Admin     →  admin@delivio.com"
echo "  🛍️  Client    →  alice@delivio.com"
echo "  🚴 Livreur   →  bob@delivio.com"
echo "  🍕 Pizza     →  pizzaroma@delivio.com"
echo "  🍣 Sushi     →  sushitokyo@delivio.com"
echo "  🍔 Burger    →  burger@delivio.com"
echo "═══════════════════════════════════════════════════════"
echo ""
echo "  Pour arrêter : docker compose down"
echo "  Pour les logs : docker compose logs -f"
echo ""
