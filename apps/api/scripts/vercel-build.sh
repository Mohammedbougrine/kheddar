#!/usr/bin/env bash
# Build de l'API pour Vercel (appelé depuis apps/api/vercel.json).
# Vercel limite buildCommand à 256 caractères : les étapes sont donc ici.
set -euo pipefail
cd "$(dirname "$0")/../../.."

pnpm --filter @kheddar/shared build
pnpm --filter @kheddar/db build

# Migrations et données de départ : connexion directe (non poolée) si Neon la fournit.
MIGRATE_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}"
if [ -z "$MIGRATE_URL" ]; then
  echo "ERREUR : DATABASE_URL n'est pas défini dans les variables d'environnement du projet Vercel." >&2
  exit 1
fi
DATABASE_URL="$MIGRATE_URL" pnpm --filter @kheddar/db migrate:deploy
DATABASE_URL="$MIGRATE_URL" pnpm --filter @kheddar/db seed

pnpm --filter @kheddar/api build
