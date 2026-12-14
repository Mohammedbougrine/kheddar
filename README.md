# KHEddAR

Marketplace multi-commerçants avec livraison à domicile (Témara, Rabat, Salé, Kénitra). MAD, français/arabe, paiement à la livraison.

## Structure

```
apps/
  api/      NestJS (monolithe modulaire, REST + OpenAPI sur /docs)
  web/      Next.js + Tailwind : site client, espace commerçant, back-office (responsive PC/téléphone, RTL)
  mobile/   Expo (React Native) : application client + livreur
packages/
  shared/   statuts, transitions, rôles, zones, montants (centimes MAD)
  db/       schéma Prisma (PostgreSQL + PostGIS)
infra/      docker-compose de dev (PostGIS, Redis, MinIO)
docs/       plan des lots
```

## Démarrer

```bash
cp .env.example .env
pnpm install
pnpm db:up            # PostGIS, Redis, MinIO
pnpm --filter @kheddar/shared build && pnpm --filter @kheddar/db build
pnpm db:migrate
pnpm --filter @kheddar/db seed   # admin (SEED_ADMIN_PHONE) + catégories
pnpm --filter @kheddar/api dev    # http://localhost:3001/v1/health, /docs
pnpm --filter @kheddar/web dev    # http://localhost:3000/fr ou /ar
pnpm --filter @kheddar/mobile dev
```

## Authentification

- `POST /v1/auth/otp/request {phone}` puis `POST /v1/auth/otp/verify {phone, code}` : renvoie un JWT. Le compte client est créé à la première connexion.
- En dev, le code OTP s'affiche dans les logs de l'API (`SMS_PROVIDER=console`).
- `POST /v1/auth/refresh` : nouveau jeton avec les rôles à jour (après approbation d'un dossier).

## Dossiers commerçant / livreur

`POST /v1/partner-applications` (DRAFT) → `PATCH` pour compléter → transition `SUBMITTED` → back-office (rôle ADMIN) : `UNDER_REVIEW`, `APPROVED`, `NEEDS_CORRECTION` (motif), `REJECTED` (motif), `SUSPENDED` (motif). L'approbation crée le commerçant (avec sa boutique) ou le livreur et ajoute le rôle. Chaque changement est journalisé.

## Tests

`pnpm --filter @kheddar/api test` : tests unitaires, plus un parcours complet si `DATABASE_URL` pointe vers une base migrée.
