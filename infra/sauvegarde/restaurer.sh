#!/usr/bin/env bash
# Restaure une sauvegarde chiffrée dans une base VIDE, puis contrôle le résultat.
#   DATABASE_URL=… BACKUP_PASSPHRASE=… restaurer.sh fichier.dump.gpg
# Refuse toute base qui contient déjà des tables : une restauration n'écrase jamais rien.
set -euo pipefail
source "$(dirname "$0")/commun.sh"

FICHIER="${1:?usage : restaurer.sh fichier.dump.gpg}"
[ -f "$FICHIER" ] || erreur "fichier introuvable : $FICHIER"
[ -n "${DATABASE_URL:-}" ] || erreur "DATABASE_URL absent (base vide de destination)."
[ -n "${BACKUP_PASSPHRASE:-}" ] || erreur "BACKUP_PASSPHRASE absente."

URL="$(url_directe "$DATABASE_URL")"
sql() { pg psql "$URL" -X -q -v ON_ERROR_STOP=1 -At -c "$1"; }

# spatial_ref_sys appartient à PostGIS, déjà présent dans certaines bases neuves.
TABLES="$(sql "select count(*) from pg_tables where schemaname = 'public' and tablename <> 'spatial_ref_sys'")"
[ "$TABLES" = 0 ] || erreur "la base de destination contient déjà $TABLES tables. Utiliser une base neuve et vide."

# Contrôle de la phrase secrète et de l'intégrité avant de toucher à la base.
gpg_phrase --decrypt "$FICHIER" > /dev/null || erreur "déchiffrement impossible : phrase secrète fausse ou fichier abîmé."

sql 'create extension if not exists postgis'
# Le schéma public existe déjà dans une base neuve : on retire sa création. Tout le reste passe
# dans une seule transaction, donc soit la restauration est complète, soit la base reste vide.
gpg_phrase --decrypt "$FICHIER" \
  | pg pg_restore --no-owner --no-acl --file=- \
  | sed -E '/^CREATE SCHEMA public;$/d' \
  | pg psql "$URL" -X -q -v ON_ERROR_STOP=1 --single-transaction > /dev/null

echo "Contenu restauré :"
for t in _prisma_migrations User Category Merchant Product Order; do
  n="$(sql "select count(*) from public.\"$t\"")"
  echo "  $t : $n"
  case "$t" in
    _prisma_migrations|User|Category) [ "$n" -gt 0 ] || erreur "la table $t est vide : sauvegarde inutilisable." ;;
  esac
done
echo "Restauration terminée."
