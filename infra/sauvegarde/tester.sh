#!/usr/bin/env bash
# Test aller-retour, lancé par la CI : sauvegarde, restauration, comparaison des données.
#   DATABASE_URL = base migrée avec des données ; une seconde base est créée sur le même serveur.
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
source "$ICI/commun.sh"

SOURCE="$(url_directe "$DATABASE_URL")"
COPIE="$(printf '%s' "$SOURCE" | sed -E 's#(://[^/]+/)[^?]+#\1kheddar_copie#')"
TMP="$(mktemp -d)"
trap 'psql "$SOURCE" -X -q -c "drop database if exists kheddar_copie" || true; rm -rf "$TMP"' EXIT
export BACKUP_PASSPHRASE="phrase de test assez longue"
psql "$SOURCE" -X -q -c 'drop database if exists kheddar_copie' -c 'create database kheddar_copie'

echo "1. sauvegarde"
"$ICI/sauvegarder.sh" "$TMP/base.dump.gpg"
if LC_ALL=C grep -aqE 'PGDMP|\+212' "$TMP/base.dump.gpg"; then erreur "données lisibles dans le fichier chiffré"; fi

echo "2. une mauvaise phrase secrète est refusée"
if BACKUP_PASSPHRASE="mauvaise phrase secrète" DATABASE_URL="$COPIE" "$ICI/restaurer.sh" "$TMP/base.dump.gpg" 2>/dev/null; then
  erreur "restauration acceptée avec une mauvaise phrase"
fi

echo "3. restauration dans une base vide"
DATABASE_URL="$COPIE" "$ICI/restaurer.sh" "$TMP/base.dump.gpg"

echo "4. comparaison du contenu et de la structure"
contenu() { pg_dump "$1" --schema=public --no-owner --no-acl --exclude-table-data='public."OtpChallenge"' | grep -vE '^\\(un)?restrict |^CREATE SCHEMA public;' | LC_ALL=C sort; }
diff <(contenu "$SOURCE") <(contenu "$COPIE") > "$TMP/diff" || { head -20 "$TMP/diff"; erreur "la copie diffère de l'original"; }

echo "5. une base non vide est refusée"
if DATABASE_URL="$COPIE" "$ICI/restaurer.sh" "$TMP/base.dump.gpg" 2>/dev/null; then erreur "une base non vide a été écrasée"; fi
echo "Sauvegarde et restauration : OK"
