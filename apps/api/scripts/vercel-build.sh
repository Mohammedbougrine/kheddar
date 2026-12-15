#!/usr/bin/env bash
# Build de l'API pour Vercel (appelé depuis apps/api/vercel.json).
# Vercel limite buildCommand à 256 caractères : les étapes sont donc ici.
set -euo pipefail
cd "$(dirname "$0")/../../.."

STEP="démarrage"
trap 'echo "KHEDDAR-ECHEC : étape « $STEP » (voir les lignes juste au-dessus)" >&2' ERR
step() { STEP="$1"; echo ""; echo "=== KHEDDAR : $1 ==="; }

step "1/5 build du paquet shared"
pnpm --filter @kheddar/shared build

step "2/5 build du paquet db (prisma generate)"
pnpm --filter @kheddar/db build

# Migrations et données de départ : connexion directe (non poolée) si Neon la fournit.
MIGRATE_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}"
if [ -z "$MIGRATE_URL" ]; then
  echo "KHEDDAR-ECHEC : DATABASE_URL absent pour l'environnement ${VERCEL_ENV:-?}. Ajoute-le dans Settings > Environment Variables (cocher Production ET Preview)." >&2
  exit 1
fi
for v in JWT_SECRET SEED_ADMIN_PHONE; do
  [ -n "${!v:-}" ] || echo "KHEDDAR-AVERTISSEMENT : $v absent pour l'environnement ${VERCEL_ENV:-?}." >&2
done

step "3/5 migrations de la base"
DATABASE_URL="$MIGRATE_URL" pnpm --filter @kheddar/db migrate:deploy

step "4/5 données de départ (seed)"
DATABASE_URL="$MIGRATE_URL" pnpm --filter @kheddar/db seed

step "5/5 build de l'API"
pnpm --filter @kheddar/api build
# Dossier statique vide : l'API est servie uniquement par la fonction api/index.js.
# (Avec outputDirectory ".", Vercel servait api/index.js comme un simple fichier.)
mkdir -p apps/api/public && touch apps/api/public/.keep
echo "=== KHEDDAR : build terminé ==="
