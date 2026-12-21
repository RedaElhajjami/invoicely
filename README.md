# Invoicely

Application SaaS de facturation pour freelancers : créez vos factures, envoyez-les par email, faites-les payer en ligne avec Stripe, et laissez l'app relancer automatiquement les retards.

> Projet portfolio. Démo : _lien à venir après le déploiement_

![CI](https://github.com/RedaElhajjami/invoicely/actions/workflows/ci.yml/badge.svg)

## Fonctionnalités

- **Connexion** email + mot de passe (Supabase Auth).
- **Clients** : création, modification, suppression.
- **Factures** : lignes (quantité décimale, prix unitaire), TVA, remise, total calculé, numéro automatique `INV-2026-0001`, statuts brouillon / envoyée / payée / en retard / annulée.
- **PDF** généré côté serveur (WeasyPrint) et **page publique** `/i/<token>` : le client voit sa facture sans créer de compte.
- **Envoi par email** (Resend) avec le lien de paiement et le PDF joint.
- **Paiement en ligne** : Stripe Checkout + webhook qui marque la facture payée.
- **Relances automatiques** : 3 jours avant l'échéance, le jour même, puis tous les 7 jours de retard (3 au maximum).
- **Tableau de bord** : facturé, encaissé, en attente, en retard (par devise) et dernières factures.
- **Suivi du temps relié à GitHub** : le freelancer connecte son compte GitHub (OAuth), choisit un dépôt et une semaine, et Invoicely propose des lignes de facture toutes prêtes à partir de ses commits et pull requests (« Fix bug paiement (#7), 2 h »), qu'il ajuste avant de les ajouter.
- **Surveillance des sites livrés** : le freelancer ajoute les adresses des sites de ses clients ; ils sont vérifiés toutes les 5 minutes (code HTTP, temps de réponse, historique des 4 dernières heures, % de disponibilité). Un email part quand un site tombe, puis quand il revient.
- **Projets (Kanban)** : un tableau par client avec les colonnes À faire, En cours, Fait. Glisser-déposer (ou boutons, au clavier), et import des issues ouvertes d'un dépôt GitHub.

## Stack

| Couche | Technologies |
| --- | --- |
| Front | Next.js 16 (App Router, TypeScript strict), Tailwind CSS 4 |
| API | Python 3.12, FastAPI, Pydantic, supabase-py |
| Base et auth | Supabase (Postgres, Auth, Row Level Security) |
| Paiement | Stripe Checkout + webhooks (mode test) |
| PDF / emails | WeasyPrint + Jinja2, Resend |
| Qualité | pytest (135 tests), Playwright, Ruff, ESLint, GitHub Actions |
| Déploiement | Vercel (front), Render (API), Supabase (base) |

## Architecture

```mermaid
flowchart LR
    F[Freelancer<br/>navigateur] -->|Next.js| W[Front<br/>Vercel]
    C[Client du freelancer] -->|/i/token| W
    W -->|Auth| SA[Supabase Auth]
    W -->|JWT dans Authorization| API[FastAPI<br/>Render]
    API -->|requêtes avec le JWT : RLS| DB[(Supabase<br/>Postgres)]
    API -->|Checkout Session| S[Stripe]
    S -->|webhook signé| API
    API -->|emails + PDF| R[Resend]
    GH[GitHub Actions<br/>cron quotidien] -->|POST /jobs/reminders| API
    CRON[Supabase pg_cron<br/>toutes les 5 min] -->|POST /jobs/monitors| API
    API -->|GET| SITES[Sites des clients]
```

- Le front envoie le **JWT Supabase** à FastAPI, qui le vérifie avec les **clés publiques (JWKS)** du projet : aucun secret JWT à stocker.
- FastAPI interroge Postgres **avec le token de l'utilisateur** : les règles **RLS** s'appliquent, un freelancer ne peut jamais lire les données d'un autre, même en cas de bug dans l'API.
- La clé secrète Supabase n'est utilisée que là où il n'y a pas d'utilisateur : page publique, webhook Stripe, relances.

## Choix techniques

- **Montants en centimes** (`bigint` en base, `int` en Python, entiers en TypeScript) : jamais de float pour de l'argent. Arrondi au demi supérieur, identique côté front et back.
- **Webhook idempotent** : contrainte `unique` sur `stripe_payment_intent`. Si Stripe renvoie le même événement, aucun second paiement n'est créé.
- **Numérotation sans doublon** : fonction Postgres `next_invoice_number()` avec un compteur par freelancer et par année (upsert atomique).
- **Token public non devinable** : 24 octets aléatoires (48 caractères hexadécimaux), et un brouillon n'est jamais public.
- **PDF sûr** : WeasyPrint ne peut charger que des images du Storage Supabase (pas d'accès au réseau interne).
- **Estimation du temps depuis GitHub** : commits triés par date ; deux commits à moins de 2 h d'écart font partie de la même session (l'écart est compté), le premier commit d'une session compte 30 min. Les commits d'une PR donnent une ligne (titre de la PR), les autres sont regroupés par jour. Arrondi au quart d'heure. Les commits « squash » d'une PR déjà comptée et les commits de fusion sont ignorés.
- **Token GitHub chiffré** (Fernet) en base, jamais renvoyé au front ; le paramètre `state` d'OAuth est signé, lié à l'utilisateur et valable 10 min (protection CSRF).
- **Surveillance sans fausse alerte** : un site n'est déclaré hors ligne qu'après 2 échecs de suite ; une redirection (301/302) compte comme « en ligne ». Les vérifications tournent en parallèle (10 à la fois, 10 s maximum chacune) et l'historique est gardé 7 jours.
- **Pas de SSRF** : avant chaque vérification, l'adresse est résolue et refusée si elle pointe vers le réseau interne (localhost, 10.x, 192.168.x, 169.254.x…), et les redirections ne sont pas suivies.
- **Tâche planifiée dans la base** : `pg_cron` + `pg_net` appellent l'API toutes les 5 minutes ; l'URL de l'API et la clé `JOBS_SECRET` sont lues dans le coffre Supabase (Vault), jamais dans le code.
- **Ordre des tâches Kanban** : positions entières renumérotées par l'API à chaque déplacement ; le front affiche le résultat tout de suite puis le remplace par la réponse du serveur (et l'annule en cas d'erreur).
- **Aucune clé dans le code** : tout passe par des variables d'environnement (`.env.example`).

## Lancer le projet en local

Prérequis : Docker Desktop, Node 22, pnpm, un projet Supabase.

```bash
git clone https://github.com/RedaElhajjami/invoicely.git
cd invoicely
cp .env.example .env                       # puis remplir les valeurs
cp frontend/.env.example frontend/.env.local

pnpm dlx supabase link --project-ref <ref>
pnpm dlx supabase db push --remote         # crée les tables et les règles RLS

docker compose up --build                  # API sur http://localhost:8000 (doc : /docs)
cd frontend && pnpm install && pnpm dev    # front sur http://localhost:3000
```

Paiements en local : `docker compose --profile stripe up` lance aussi le Stripe CLI, qui relaie les webhooks vers l'API. Copiez le `whsec_...` affiché dans `STRIPE_WEBHOOK_SECRET`.

Sans `RESEND_API_KEY`, les emails sont affichés dans les logs au lieu d'être envoyés.

Surveillance des sites toutes les 5 minutes : la migration crée la tâche `pg_cron`. Il reste à lui donner l'adresse de l'API et la clé, une seule fois, dans le **SQL Editor** de Supabase :

```sql
select vault.create_secret('https://<votre-api>.onrender.com', 'backend_url');
select vault.create_secret('<valeur de JOBS_SECRET>', 'jobs_secret');
```

En local, le bouton « Vérifier maintenant » de la page Sites fait la même vérification à la demande.

## Variables d'environnement

| Variable | Rôle |
| --- | --- |
| `SUPABASE_URL` | URL du projet Supabase |
| `SUPABASE_ANON_KEY` | clé publishable (`sb_publishable_...`) |
| `SUPABASE_SERVICE_ROLE_KEY` | clé secrète (`sb_secret_...`), backend uniquement |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Stripe en mode test |
| `RESEND_API_KEY` / `EMAIL_FROM` | envoi des emails |
| `FRONTEND_URL` | URL du front (CORS et liens dans les emails) |
| `JOBS_SECRET` | protège `POST /jobs/reminders` et `POST /jobs/monitors` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | OAuth App GitHub (callback : `<FRONTEND_URL>/settings/github/callback`) |
| `GITHUB_TOKEN_KEY` | clé Fernet qui chiffre les tokens GitHub en base |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_API_URL` | front |

## Tests

```bash
docker compose exec backend pytest      # 135 tests : calculs, factures, PDF, Stripe, relances, GitHub, sites, Kanban
docker compose exec backend ruff check .
cd frontend && pnpm lint && pnpm build && pnpm test:e2e   # Playwright
```

Les tests du backend remplacent Supabase, Stripe et Resend par des doublures en mémoire. Les signatures des webhooks Stripe sont, elles, vérifiées pour de vrai.

## Structure

```
backend/    FastAPI : app/routers, app/services, app/schemas, app/templates, tests
frontend/   Next.js : app/, components/, lib/, e2e/
supabase/   migrations SQL (tables, RLS, numérotation)
.github/    CI (tests + lint + build) et relances quotidiennes
```
