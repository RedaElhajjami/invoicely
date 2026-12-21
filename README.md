# Devnest

Tout le travail d'un développeur au même endroit : projets, commits, pull requests, déploiements, sites en ligne et, pour les freelances, factures payées en ligne.

**Démo : [dev-nest-app.vercel.app](https://dev-nest-app.vercel.app)**

![Accueil de Devnest](docs/screenshots/home.jpg)

## Pour qui

À l'inscription, chacun choisit son mode. Le menu ne garde que ce qui sert, le reste est rangé sous « Plus ».

| Mode | Ce qui passe en premier |
| --- | --- |
| **Freelance** | Tableau de bord, factures, clients, puis Projets, Activité, Sites |
| **Étudiant** | Projets (perso, sans client), Activité, Guide Git, Outils |
| **Dev en équipe** | Activité, Revues de PR, Déploiements, Sites, Projets |

## Fonctionnalités

**Suivre son travail**
- **Activité** : commits par dépôt et par jour, temps de code estimé, PR, tâches finies, résumé à copier pour un daily. Les commits faits avec un email non relié à GitHub sont comptés aussi.
- **Revues de PR** : les PR qui attendent ma revue et mes PR qui traînent (plus de 3 jours sans mouvement), avec un badge dans le menu.
- **Projets (Kanban)** : un tableau par client ou par projet perso (À faire, En cours, Fait). Glisser-déposer ou clavier, et import des issues GitHub.
- **Déploiements** : dernier déploiement de chaque projet Vercel et Render, filtres par service, et un email si un build échoue (vérifié toutes les 10 minutes).
- **Sites** : surveillance toutes les 5 minutes (code HTTP, temps de réponse, disponibilité), et un email quand un site tombe puis revient.

**Être payé (freelance)**
- **Factures** : lignes, TVA, remise, numéro automatique sans doublon, statuts brouillon, envoyée, payée, en retard, annulée.
- **PDF** (WeasyPrint) et **page publique** `/i/<token>` : le client voit sa facture sans compte et paie par carte (**Stripe Checkout**).
- **Emails** (Resend) avec le PDF joint, et **relances automatiques** : 3 jours avant l'échéance, le jour même, puis tous les 7 jours de retard (3 au maximum).
- **Temps importé de GitHub** : Devnest propose des lignes de facture à partir des commits et PR d'une semaine.
- **Tableau de bord** : montant attendu, échéancier des factures, « À suivre », encaissé par mois.

**Apprendre et gagner du temps**
- **Guide Git et GitHub** : les commandes utiles et les erreurs courantes, expliquées simplement.
- **Boîte à outils** (dans le navigateur, rien n'est envoyé) : JSON, regex, Base64 et URL, JWT, diff, horodatage, cron. Recherche rapide avec `Ctrl+K`.

**Partout** : français et anglais, ordinateur et téléphone (barre d'onglets en bas et menu plein écran sur mobile).

| | |
| --- | --- |
| ![Tableau de bord](docs/screenshots/dashboard.jpg) | ![Activité](docs/screenshots/activity.jpg) |
| ![Déploiements](docs/screenshots/deploys.jpg) | ![Facture publique](docs/screenshots/public.jpg) |

<p align="center"><img src="docs/screenshots/mobile.jpg" alt="Version mobile" width="520"></p>

## Stack

| Couche | Technologies |
| --- | --- |
| Front | Next.js 16 (App Router, TypeScript strict), React, Tailwind CSS 4, i18n FR/EN |
| API | Python 3.12, FastAPI, Pydantic, supabase-py |
| Base et auth | Supabase (Postgres, Auth, Row Level Security, Vault, pg_cron, pg_net) |
| Paiement | Stripe Checkout + webhooks (mode test) |
| PDF et emails | WeasyPrint + Jinja2, Resend |
| Intégrations | GitHub (OAuth + API REST), Vercel API, Render API |
| Qualité | pytest (179 tests), Playwright, Ruff, ESLint, GitHub Actions |
| Hébergement | Vercel (front), Render (API en Docker), Supabase (base) |

## Architecture

```mermaid
flowchart LR
    U[Dev<br/>navigateur] --> W[Front Next.js<br/>Vercel]
    C[Client du freelance] -->|/i/token| W
    W -->|connexion| SA[Supabase Auth]
    W -->|JWT| API[API FastAPI<br/>Render]
    API -->|requêtes avec le JWT : RLS| DB[(Supabase<br/>Postgres)]
    API --> S[Stripe]
    S -->|webhook signé| API
    API --> R[Resend<br/>emails + PDF]
    API --> GH[GitHub API]
    API --> VR[Vercel et Render]
    CRON[Supabase pg_cron] -->|sites 5 min<br/>déploiements 10 min| API
    GA[GitHub Actions<br/>chaque jour] -->|relances| API
```

- Le front envoie le **JWT Supabase** à l'API, qui le vérifie avec les **clés publiques (JWKS)** du projet : aucun secret JWT à stocker.
- L'API interroge Postgres **avec le token de l'utilisateur** : les règles **RLS** s'appliquent, un utilisateur ne peut jamais lire les données d'un autre, même en cas de bug dans l'API.
- La clé secrète Supabase ne sert que là où il n'y a pas d'utilisateur : page publique, webhook Stripe, tâches planifiées.
- Le navigateur ne parle jamais directement à Stripe, GitHub, Vercel ou Render : c'est l'API qui le fait.

## Choix techniques

- **Montants en centimes** (`bigint` en base, `int` en Python, entiers en TypeScript) : jamais de float pour de l'argent.
- **Webhook idempotent** : contrainte `unique` sur `stripe_payment_intent`, donc un événement reçu deux fois ne crée pas deux paiements. La clé d'idempotence du Checkout inclut l'adresse du site.
- **Numérotation sans doublon** : fonction Postgres `next_invoice_number()` avec un compteur par utilisateur et par année.
- **Token public non devinable** : 24 octets aléatoires, et un brouillon n'est jamais public.
- **Tokens GitHub, Vercel et Render chiffrés** (Fernet) en base, jamais renvoyés au front. Le `state` OAuth est signé, lié à l'utilisateur et valable 10 minutes.
- **Activité GitHub** : dépôts poussés récemment + fil d'activité, puis commits de chaque branche, gardés s'ils sont à l'utilisateur (login, nom ou email). Temps estimé : deux commits à moins de 2 h d'écart font partie de la même séance, le premier compte 30 minutes.
- **Surveillance sans fausse alerte** : hors ligne après 2 échecs de suite. **Pas de SSRF** : les adresses du réseau interne sont refusées et les redirections ne sont pas suivies.
- **Tâches planifiées dans la base** : `pg_cron` + `pg_net` appellent l'API. L'URL et `JOBS_SECRET` sont lus dans le Vault de Supabase, jamais dans le code.
- **Mode de compte sans clignotement** : posé sur `<html data-mode>` avant l'affichage, le CSS n'affiche que le menu du mode.
- **Aucune clé dans le code** : tout passe par des variables d'environnement (`.env.example`).

## Lancer le projet en local

Prérequis : Docker Desktop, Node 22, pnpm, un projet Supabase.

```bash
git clone https://github.com/RedaElhajjami/invoicely.git
cd invoicely
cp .env.example .env                       # puis remplir les valeurs
cp frontend/.env.example frontend/.env.local

pnpm dlx supabase link --project-ref <ref>
pnpm dlx supabase db push --remote         # tables, RLS, tâches pg_cron

docker compose up --build                  # API sur http://localhost:8000 (doc : /docs)
cd frontend && pnpm install && pnpm dev    # front sur http://localhost:3000
```

- Paiements en local : `docker compose --profile stripe up` lance aussi le Stripe CLI, qui relaie les webhooks. Copiez le `whsec_...` affiché dans `STRIPE_WEBHOOK_SECRET`.
- Sans `RESEND_API_KEY`, les emails sont affichés dans les logs au lieu d'être envoyés.
- Tâches planifiées (sites, déploiements) : donnez une seule fois l'adresse de l'API et la clé, dans le **SQL Editor** de Supabase :

```sql
select vault.create_secret('https://<votre-api>.onrender.com', 'backend_url');
select vault.create_secret('<valeur de JOBS_SECRET>', 'jobs_secret');
```

## Déploiement

| Service | Réglage |
| --- | --- |
| Render (API) | Service Docker sur `backend/`, variables du tableau ci-dessous, `FRONTEND_URL` sans `/` final |
| Vercel (front) | Projet sur `frontend/`, variables `NEXT_PUBLIC_*` |
| Stripe | Webhook `https://<api>/webhooks/stripe`, événement `checkout.session.completed` |
| GitHub | OAuth App, callback `https://<front>/settings/github/callback` |
| GitHub Actions | Secrets `BACKEND_URL` et `JOBS_SECRET` pour les relances quotidiennes |

## Variables d'environnement

| Variable | Rôle |
| --- | --- |
| `SUPABASE_URL` | URL du projet Supabase |
| `SUPABASE_ANON_KEY` | clé publishable (`sb_publishable_...`) |
| `SUPABASE_SERVICE_ROLE_KEY` | clé secrète (`sb_secret_...`), backend uniquement |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Stripe en mode test |
| `RESEND_API_KEY` / `EMAIL_FROM` | envoi des emails |
| `FRONTEND_URL` | URL du front (CORS et liens dans les emails) |
| `JOBS_SECRET` | protège `POST /jobs/reminders`, `/jobs/monitors` et `/jobs/deploys` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | OAuth App GitHub |
| `GITHUB_TOKEN_KEY` | clé Fernet qui chiffre les tokens GitHub, Vercel et Render |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_API_URL` | front |

## Tests

```bash
docker compose exec backend pytest      # 179 tests : factures, PDF, Stripe, relances, GitHub, Activité, sites, Kanban, déploiements
docker compose exec backend ruff check .
cd frontend && pnpm lint && pnpm build && pnpm test:e2e   # Playwright
```

Les tests du backend remplacent Supabase, Stripe, Resend et GitHub par des doublures en mémoire. Les signatures des webhooks Stripe, elles, sont vérifiées pour de vrai.

## Structure

```
backend/    API FastAPI : app/routers, app/services, app/schemas, app/templates, tests
frontend/   Next.js : app/[lang] (une page par dossier), components/, lib/ (api, i18n, outils), e2e/
supabase/   migrations SQL (tables, RLS, numérotation, tâches pg_cron)
docs/       captures d'écran du README
.github/    CI (tests + lint + build) et relances quotidiennes
```
