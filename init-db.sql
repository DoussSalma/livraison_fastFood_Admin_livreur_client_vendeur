-- ============================================================
-- DELIVIO - Database Schema
-- Marketplace de livraison (Uber Eats / Glovo style)
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── ENUM TYPES ─────────────────────────────────────────────
CREATE TYPE role_utilisateur AS ENUM ('CLIENT', 'LIVREUR', 'VENDEUR', 'ADMIN');
CREATE TYPE statut_commande AS ENUM ('CREE', 'CONFIRMEE', 'EN_PREPARATION', 'EN_COURS', 'LIVREE', 'ANNULEE');
CREATE TYPE statut_livraison AS ENUM ('EN_ATTENTE', 'ACCEPTEE', 'EN_COURS', 'LIVREE', 'ECHOUEE');
CREATE TYPE type_vendeur AS ENUM ('RESTAURANT', 'GROCERY', 'PHARMACIE', 'AUTRE');
CREATE TYPE type_notification AS ENUM ('COMMANDE', 'LIVRAISON', 'SYSTEME', 'PROMO');

-- ─── UTILISATEURS ───────────────────────────────────────────
CREATE TABLE utilisateurs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    role role_utilisateur NOT NULL DEFAULT 'CLIENT',
    date_inscription TIMESTAMP DEFAULT NOW(),
    actif BOOLEAN DEFAULT TRUE,
    -- Client fields
    adresse_defaut TEXT,
    solde DECIMAL(10,2) DEFAULT 0,
    -- Livreur fields
    vehicule VARCHAR(100),
    disponible BOOLEAN DEFAULT FALSE,
    note DECIMAL(3,2) DEFAULT 5.0,
    -- Vendeur fields
    adresse_vendeur TEXT,
    type_vendeur type_vendeur,
    description_vendeur TEXT,
    image_vendeur TEXT,
    -- Admin fields
    niveau INTEGER DEFAULT 1
);

-- ─── PRODUITS ───────────────────────────────────────────────
CREATE TABLE produits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom VARCHAR(200) NOT NULL,
    description TEXT,
    prix DECIMAL(10,2) NOT NULL CHECK (prix >= 0),
    image TEXT,
    categorie VARCHAR(100),
    disponible BOOLEAN DEFAULT TRUE,
    vendeur_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    date_creation TIMESTAMP DEFAULT NOW(),
    date_modification TIMESTAMP DEFAULT NOW()
);

-- ─── COMMANDES ──────────────────────────────────────────────
CREATE TABLE commandes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date_creation TIMESTAMP DEFAULT NOW(),
    adresse_livraison TEXT NOT NULL,
    statut statut_commande DEFAULT 'CREE',
    distance_km DECIMAL(8,2),
    prix_total DECIMAL(10,2) NOT NULL DEFAULT 0,
    client_id UUID NOT NULL REFERENCES utilisateurs(id),
    vendeur_id UUID NOT NULL REFERENCES utilisateurs(id),
    note_client TEXT,
    date_modification TIMESTAMP DEFAULT NOW()
);

-- ─── ARTICLES COMMANDE ──────────────────────────────────────
CREATE TABLE articles_commande (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    commande_id UUID NOT NULL REFERENCES commandes(id) ON DELETE CASCADE,
    produit_id UUID NOT NULL REFERENCES produits(id),
    quantite INTEGER NOT NULL CHECK (quantite > 0),
    prix_unitaire DECIMAL(10,2) NOT NULL,
    nom_produit VARCHAR(200) NOT NULL -- snapshot du nom au moment de la commande
);

-- ─── LIVRAISONS ─────────────────────────────────────────────
CREATE TABLE livraisons (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    commande_id UUID UNIQUE NOT NULL REFERENCES commandes(id),
    livreur_id UUID REFERENCES utilisateurs(id),
    statut statut_livraison DEFAULT 'EN_ATTENTE',
    date_debut TIMESTAMP,
    date_fin TIMESTAMP,
    itineraire TEXT,
    duree_estimee INTEGER, -- minutes
    distance_km DECIMAL(8,2)
);

-- ─── TRACKING GPS ───────────────────────────────────────────
CREATE TABLE tracking_gps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    livraison_id UUID NOT NULL REFERENCES livraisons(id) ON DELETE CASCADE,
    latitude DECIMAL(10,8) NOT NULL,
    longitude DECIMAL(11,8) NOT NULL,
    vitesse DECIMAL(6,2),
    timestamp TIMESTAMP DEFAULT NOW()
);

-- ─── NOTIFICATIONS ──────────────────────────────────────────
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    utilisateur_id UUID NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    type type_notification DEFAULT 'SYSTEME',
    lu BOOLEAN DEFAULT FALSE,
    date_creation TIMESTAMP DEFAULT NOW(),
    reference_id UUID -- ID de la commande ou livraison concernée
);

-- ─── INDEXES ────────────────────────────────────────────────
CREATE INDEX idx_produits_vendeur ON produits(vendeur_id);
CREATE INDEX idx_commandes_client ON commandes(client_id);
CREATE INDEX idx_commandes_vendeur ON commandes(vendeur_id);
CREATE INDEX idx_commandes_statut ON commandes(statut);
CREATE INDEX idx_livraisons_livreur ON livraisons(livreur_id);
CREATE INDEX idx_tracking_livraison ON tracking_gps(livraison_id);
CREATE INDEX idx_notifications_user ON notifications(utilisateur_id, lu);

-- ─── SEED DATA ──────────────────────────────────────────────
-- Password for all: "password123" (bcrypt hash)
INSERT INTO utilisateurs (id, nom, email, mot_de_passe, role, adresse_defaut, solde) VALUES
('00000000-0000-0000-0000-000000000001', 'Admin Delivio', 'admin@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'ADMIN', NULL, 0),
('00000000-0000-0000-0000-000000000002', 'Alice Martin', 'alice@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'CLIENT', '12 Rue de la Paix, Paris', 150.00),
('00000000-0000-0000-0000-000000000003', 'Bob Livreur', 'bob@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'LIVREUR', NULL, 0),
('00000000-0000-0000-0000-000000000004', 'Pizza Roma', 'pizzaroma@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'VENDEUR', NULL, 0),
('00000000-0000-0000-0000-000000000005', 'Sushi Tokyo', 'sushitokyo@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'VENDEUR', NULL, 0),
('00000000-0000-0000-0000-000000000006', 'BurgerKing Express', 'burger@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'VENDEUR', NULL, 0),
('00000000-0000-0000-0000-000000000007', 'Carlos Livreur', 'carlos@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'LIVREUR', NULL, 0),
('00000000-0000-0000-0000-000000000008', 'Sophie Client', 'sophie@delivio.com', '$2b$10$rQZ8K2mN1pL9wX4vY6uI3OQJ5bN7cM8dE0fG2hI4jK6lN8mP0qR2s', 'CLIENT', '45 Avenue Victor Hugo, Lyon', 200.00);

-- Update vendeur fields
UPDATE utilisateurs SET adresse_vendeur='Via Roma 15, Paris', type_vendeur='RESTAURANT', description_vendeur='Authentique pizza italienne depuis 1995', image_vendeur='🍕' WHERE id='00000000-0000-0000-0000-000000000004';
UPDATE utilisateurs SET adresse_vendeur='Rue du Temple 88, Paris', type_vendeur='RESTAURANT', description_vendeur='Sushis frais préparés chaque matin', image_vendeur='🍣' WHERE id='00000000-0000-0000-0000-000000000005';
UPDATE utilisateurs SET adresse_vendeur='Boulevard Haussmann 22, Paris', type_vendeur='RESTAURANT', description_vendeur='Burgers gourmets & frites maison', image_vendeur='🍔' WHERE id='00000000-0000-0000-0000-000000000006';
UPDATE utilisateurs SET vehicule='Scooter', disponible=TRUE, note=4.8 WHERE id='00000000-0000-0000-0000-000000000003';
UPDATE utilisateurs SET vehicule='Vélo électrique', disponible=TRUE, note=4.9 WHERE id='00000000-0000-0000-0000-000000000007';

-- Produits Pizza Roma
INSERT INTO produits (id, nom, description, prix, categorie, vendeur_id, image) VALUES
('10000000-0000-0000-0000-000000000001', 'Pizza Margherita', 'Tomate, mozzarella, basilic frais', 9.90, 'Pizzas', '00000000-0000-0000-0000-000000000004', '🍕'),
('10000000-0000-0000-0000-000000000002', 'Pizza 4 Fromages', 'Mozzarella, gorgonzola, parmesan, chèvre', 12.50, 'Pizzas', '00000000-0000-0000-0000-000000000004', '🍕'),
('10000000-0000-0000-0000-000000000003', 'Pizza Pepperoni', 'Tomate, mozzarella, pepperoni', 11.90, 'Pizzas', '00000000-0000-0000-0000-000000000004', '🍕'),
('10000000-0000-0000-0000-000000000004', 'Tiramisu', 'Recette traditionnelle italienne', 5.50, 'Desserts', '00000000-0000-0000-0000-000000000004', '🍮'),
('10000000-0000-0000-0000-000000000005', 'Coca-Cola 33cl', 'Boisson gazeuse', 2.50, 'Boissons', '00000000-0000-0000-0000-000000000004', '🥤');

-- Produits Sushi Tokyo
INSERT INTO produits (id, nom, description, prix, categorie, vendeur_id, image) VALUES
('10000000-0000-0000-0000-000000000006', 'Plateau Sushi 12 pièces', 'Saumon, thon, crevette x4 chacun', 15.90, 'Sushis', '00000000-0000-0000-0000-000000000005', '🍣'),
('10000000-0000-0000-0000-000000000007', 'California Roll x8', 'Concombre, avocat, surimi', 9.90, 'Makis', '00000000-0000-0000-0000-000000000005', '🍱'),
('10000000-0000-0000-0000-000000000008', 'Ramen Tonkotsu', 'Bouillon de porc, nouilles, oeuf mollet', 13.50, 'Chaud', '00000000-0000-0000-0000-000000000005', '🍜'),
('10000000-0000-0000-0000-000000000009', 'Gyoza x6', 'Raviolis grillés porc et légumes', 7.90, 'Entrées', '00000000-0000-0000-0000-000000000005', '🥟'),
('10000000-0000-0000-0000-000000000010', 'Thé Matcha', 'Thé vert japonais premium', 3.50, 'Boissons', '00000000-0000-0000-0000-000000000005', '🍵');

-- Produits BurgerKing Express
INSERT INTO produits (id, nom, description, prix, categorie, vendeur_id, image) VALUES
('10000000-0000-0000-0000-000000000011', 'Classic Burger', 'Steak haché, cheddar, salade, tomate', 8.90, 'Burgers', '00000000-0000-0000-0000-000000000006', '🍔'),
('10000000-0000-0000-0000-000000000012', 'Double Smash Burger', 'Double steak, bacon, sauce spéciale', 13.90, 'Burgers', '00000000-0000-0000-0000-000000000006', '🍔'),
('10000000-0000-0000-0000-000000000013', 'Frites Maison', 'Pommes de terre fraîches, sel de mer', 4.50, 'Accompagnements', '00000000-0000-0000-0000-000000000006', '🍟'),
('10000000-0000-0000-0000-000000000014', 'Milkshake Vanille', 'Lait entier, vanille bourbon', 5.90, 'Boissons', '00000000-0000-0000-0000-000000000006', '🥤'),
('10000000-0000-0000-0000-000000000015', 'Menu Enfant', 'Mini burger + frites + jus', 7.50, 'Menus', '00000000-0000-0000-0000-000000000006', '🎉');
