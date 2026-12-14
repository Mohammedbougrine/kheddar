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
pnpm db:migrate
pnpm --filter @kheddar/api dev    # http://localhost:3001/v1/health, /docs
pnpm --filter @kheddar/web dev    # http://localhost:3000/fr ou /ar
pnpm --filter @kheddar/mobile dev
```
