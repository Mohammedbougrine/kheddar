#!/usr/bin/env bash
# Sauvegarde chiffrée de la base.
#   DATABASE_URL=… BACKUP_PASSPHRASE=… sauvegarder.sh fichier.dump.gpg
# Les données ne sont jamais écrites en clair sur le disque.
set -euo pipefail
source "$(dirname "$0")/commun.sh"

SORTIE="${1:?usage : sauvegarder.sh fichier.dump.gpg}"
[ -n "${DATABASE_URL:-}" ] || erreur "DATABASE_URL absent."
[ "${#BACKUP_PASSPHRASE}" -ge 20 ] 2>/dev/null || erreur "BACKUP_PASSPHRASE absente ou trop courte (20 caractères minimum)."

URL="$(url_directe "$DATABASE_URL")"
trap 'rm -f "$SORTIE.partiel"' EXIT

# Les codes de connexion (OtpChallenge) expirent en quelques minutes : inutile de les conserver.
pg pg_dump "$URL" --format=custom --compress=9 --no-owner --no-acl \
    --schema=public --exclude-table-data='public."OtpChallenge"' \
  | gpg_phrase --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 \
      --compress-algo none --output "$SORTIE.partiel"

mv "$SORTIE.partiel" "$SORTIE"
echo "Sauvegarde chiffrée : $SORTIE ($(du -h "$SORTIE" | cut -f1))"
