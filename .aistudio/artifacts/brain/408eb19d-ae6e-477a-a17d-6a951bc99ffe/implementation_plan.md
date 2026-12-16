# MaintenaX (NovaSuite Africa) — Blueprint & Fondations SaaS Multi-Entreprises

Conception et livraison des fondations architecturales complètes de **MaintenaX**, la plateforme GMAO/CMMS multi-entreprises de **NovaSuite Africa**, sous la forme d'un **explorateur interactif d'architecture** accompagné d'un **générateur de squelette exportable** (archive ZIP et script d'initialisation) prêt pour Next.js 15, TypeScript, Tailwind CSS, Supabase et Vercel — strictement sans code métier.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Les choix d'architecture validés lors de l'entretien initial guident l'ensemble du blueprint et du squelette généré. Merci de valider ce plan pour lancer la construction.

- **Format de livraison confirmé** : Explorateur interactif dans l'aperçu web avec export complet du squelette de projet (téléchargement d'archive ZIP et script CLI de création).
- **Isolation multi-entreprises confirmée** : Routage par slug d'entreprise (`/app/[tenantSlug]/...`) couplé à l'isolation stricte par Row-Level Security (RLS) Supabase via `tenant_id` et matrice RBAC.
- **Périmètre modulaire confirmé** : Cinq modules métiers isolés (Actifs & équipements, Ordres de travail, Maintenance préventive & capteurs, Stocks & pièces détachées, Techniciens / RBAC / Facturation SaaS) ainsi qu'une couche de composants UI partagés et d'infrastructure.
- **Direction visuelle confirmée** : Studio technique sombre inspiré de Vercel et Linear (typographie géométrique nette, chiffres tabulaires, bordures fines 1px, zéro surcharge visuelle).

---

### 1. Overview & Core Concept

- **Ce que fait l'application** : Offre aux architectes et développeurs de NovaSuite Africa une console interactive pour inspecter, filtrer, comprendre et exporter les fondations techniques de MaintenaX. Chaque vue expose la séparation des responsabilités, les frontières entre modules, les contrats TypeScript squelettes, la configuration Next.js 15 / Vercel et les politiques d'isolation multi-entreprises Supabase — sans aucune implémentation métier prématurée.
- **Public cible** : Équipe d'ingénierie produit, architectes SaaS et Tech Leads de NovaSuite Africa démarrant le socle MaintenaX.
- **Valeur clé** : Élimine la dette technique initiale en figeant dès le premier jour les conventions de découplage modulaire, la sécurité multi-locataires (RLS) et la réutilisabilité des composants UI avant d'écrire la moindre règle métier.

---

### 2. User Experience & Visual Design

- **Parcours utilisateur principaux** :
  1. **Vue d'ensemble Architecturale** : Dès l'ouverture, l'utilisateur arrive sur un canevas structuré présentant les 4 couches du système (Couche Edge/Next.js, Modules Domaines isolés, Fondation UI Réutilisable, Socle Supabase Multi-Tenant & Vercel). Cliquer sur n'importe quel bloc filtre et ouvre son détail architectural.
  2. **Explorateur d'Arborescence & Prévisualisation de Squelettes** : Barre latérale de navigation permettant de parcourir l'arborescence complète du projet cible Next.js 15. La sélection d'un nœud affiche immédiatement son rôle architectural, ses règles de dépendance (ce qu'il a le droit d'importer ou non) et son code squelette commenté (types, signatures, configurations vides de logique métier), copiable en un clic.
  3. **Matrice Multi-Entreprises & Flux RLS** : Vue dédiée modélisant le cycle d'une requête SaaS (Résolution du slug -> Middleware Next.js -> Contexte Locataire -> Politiques RLS Supabase -> Garde RBAC) avec simulateur de rôle (Super Admin NovaSuite, Admin Entreprise, Responsable Maintenance, Technicien) montrant les accès autorisés par module.
  4. **Exportateur de Squelette** : Bouton d'action principal dans la barre supérieure ouvrant le panneau d'export : téléchargement d'une archive ZIP prête à décompresser (`maintenax-foundation.zip`) ou copie d'un script shell générant instantanément toute l'arborescence et les fichiers de fondation localement.

- **Identité Visuelle & Thème** :
  - *Direction esthétique* : Console d'ingénierie sombre, sobre et ultra-lisible dans l'esprit Vercel Dashboard et Linear.
  - *Palette & Contraste (60-30-10)* :
    - `--background` (`#090A0D`) : Toile neutre profonde occupant 60% de l'espace.
    - `--surface` (`#111318`) et `--surface-elevated` (`#171A21`) : Surfaces structurelles avec bordures fines `--border` (`#232732`), sans ombres lourdes ni cartes imbriquées.
    - `--primary` (`#F4F5F7`) et `--muted` (`#8B92A5`) : Hiérarchie de texte optimisée pour le mode sombre.
    - `--accent` (`#3B82F6`) et sémantique d'état strictement associée aux libellés (`#10B981` pour isolé/valide, `#F59E0B` pour contrainte, `#EF4444` pour frontière interdite).
  - *Typographie* : `Plus Jakarta Sans` pour les titres et la navigation, `DM Sans` pour la prose architecturale, et `JetBrains Mono` (avec `tabular-nums`) exclusivement pour les chemins, identifiants techniques, métriques de structure et extraits de squelettes.
  - *Contrat de mise en page* : Barre latérale fixe à gauche (`260px`) pour la navigation entre vues et modules, barre supérieure épurée (fil d'Ariane contextuel + bouton d'export unique), et zone principale fluide sur une largeur desktop de `1440px` avec densité maîtrisée et zéro badge décoratif.

- **Micro-interactions & États** : Transitions rapides (`<= 150ms` sur `opacity` et `transform`), filtrage instantané des modules et fichiers par recherche clavier (`Cmd/Ctrl + K` ou champ dédié), retour visuel immédiat lors de la copie de code ou génération du ZIP, et gestion explicite des états vides lors d'une recherche sans résultat.

---

### 3. Key Product Decisions & Trade-Offs

- **Architecture Modulaire par Domaine (Feature-Sliced / Modular Monolith)** :
  - *Approche retenue* : Regrouper chaque capacité métier (Actifs, Ordres de travail, Préventif, Stocks, Workforce/Facturation) dans des modules autonomes exposant uniquement une façade publique (`index` / contrats publics), interdits d'importation croisée directe entre modules frères.
  - *Pourquoi* : Permet aux équipes de NovaSuite Africa de faire évoluer ou d'extraire un module sans effet domino, tout en gardant la simplicité de déploiement d'un monorepo/monolithe modulaire sur Vercel.
  - *Alternative écartée* : Découpage purement technique par type de fichier (`components/`, `hooks/`, `services/` globaux) qui crée rapidement un couplage spaghetti dès qu'un SaaS dépasse 3 domaines.

- **Multi-Tenancy par Slug + RLS Supabase (vs Sous-domaines ou Schémas séparés)** :
  - *Approche retenue* : URL canonique `/app/[tenantSlug]/...` résolue côté serveur Next.js 15, couplée à une colonne `tenant_id` obligatoire sur toutes les tables métier protégée par des politiques RLS PostgreSQL.
  - *Pourquoi* : Déploiement zéro-friction sur Vercel sans gestion complexe de certificats wildcard par client en phase initiale, tout en garantissant l'isolation cryptographique et SQL au niveau de la base de données.
  - *Alternative écartée* : Multiplication de schémas PostgreSQL par locataire, coûteuse à migrer lors des déploiements continus.

- **Exportateur Client-Side ZIP & CLI (zéro dépendance serveur)** :
  - *Approche retenue* : Génération de l'archive ZIP et du script shell directement dans le navigateur à partir du graphe de structure maintenu en TypeScript.
  - *Pourquoi* : Garantit la disponibilité instantanée des fondations exportables sans modifier l'environnement d'exécution ni mélanger le code Next.js cible avec le code de l'explorateur.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Diagramme d'Architecture Système & Cible MaintenaX** :

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        EXPLORATEUR INTERACTIF MAINTENAX                    │
├──────────────────────┬─────────────────────────────────────────────────────┤
│  Navigation Latérale │  En-tête (Fil d'Ariane + Action Export ZIP / CLI)   │
│  - Vue Système       ├─────────────────────────────────────────────────────┤
│  - Arborescence      │  Canevas Principal                                  │
│  - Modules Domaines  │  ┌───────────────────────┐ ┌──────────────────────┐ │
│  - Multi-Tenancy RLS │  │ Graphe / Liste Filtrée│ │ Inspecteur de Nœud   │ │
│  - UI Réutilisable   │  │ (Couches, Modules,    │ │ - Responsabilité     │ │
│  - Déploiement Vercel│  │  Frontières d'import) │ │ - Règles d'isolation │ │
│                      │  └───────────────────────┘ │ - Squelette TS/SQL   │ │
└──────────────────────┴────────────────────────────┴──────────────────────┘
                                       │
                                       ▼ (Générateur Exportable)
┌────────────────────────────────────────────────────────────────────────────┐
│                 ARCHITECTURE CIBLE EXPORTÉE (NEXT.JS 15 / VERCEL)          │
├────────────────────────────────────────────────────────────────────────────┤
│  1. Routage & Edge     : App Router (Public / Auth / App [tenantSlug])     │
│  2. Noyau & Sécurité   : Middleware Tenant + Client Supabase SSR + RBAC    │
│  3. Modules Isolés     : Assets | WorkOrders | Preventive | Inventory | SaaS │
│  4. UI Réutilisable    : Primitives | Layout Shell | Data Table | Guards   │
│  5. Socle Supabase     : Migrations SQL | Politiques RLS | Types Générés   │
└────────────────────────────────────────────────────────────────────────────┘
```

- **Modèle de Données & État de l'Explorateur** :
  - `ArchitectureNode` : Représente chaque dossier et fichier de fondation (identifiant, chemin cible, type dossier/fichier, couche architecturale, module rattaché, résumé de responsabilité, règles d'import autorisées/interdites, et contenu squelette TypeScript/SQL/Config sans logique métier).
  - `DomainModuleSpec` : Décrit les 5 modules métiers MaintenaX (identifiant, périmètre fonctionnel, entités futures prévues, points d'extension UI, table SQL racine avec `tenant_id`, et permissions RBAC associées).
  - `TenantSecurityRule` : Modélise les rôles (`platform_owner`, `tenant_admin`, `maintenance_manager`, `technician`, `viewer`) et leurs droits de lecture/écriture/isolation par module.
  - `ExplorerUIState` : État réactif local gérant l'onglet actif, le nœud sélectionné, la requête de recherche, le filtre par couche/module, le rôle simulé dans la matrice multi-tenant, et l'état de la modale d'export.

- **Cartographie des Interactions & Contrôles** :
  - Barre de recherche & filtres segmentés par couche -> mettent à jour dynamiquement l'arborescence et les cartes de modules avec compteur tabulaire en temps réel.
  - Sélection d'un nœud dans l'arborescence ou dans le diagramme de couches -> bascule l'inspecteur latéral droit, affiche le contrat squelette associé et active le bouton `Copier le squelette`.
  - Sélecteur de rôle RBAC dans la vue Multi-Entreprises -> recalcule la matrice d'accès par module et met en évidence le flux de validation Middleware + RLS.
  - Bouton `Exporter le squelette` -> ouvre la fenêtre d'export permettant soit de générer et télécharger immédiatement le fichier `.zip` complet de l'architecture MaintenaX, soit de copier le script `bash` d'initialisation complète.
