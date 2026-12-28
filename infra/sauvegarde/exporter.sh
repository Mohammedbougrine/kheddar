#!/usr/bin/env bash
# Produit, à partir d'une sauvegarde, les formats SQL et Excel, chiffrés eux aussi.
#   DATABASE_URL=<base où la sauvegarde vient d'être restaurée> BACKUP_PASSPHRASE=… \
#     exporter.sh fichier.dump.gpg sortie.sql.gpg sortie.xlsx.gpg
# Les données ne sont jamais écrites en clair sur le disque.
set -euo pipefail
ICI="$(dirname "$0")"
source "$ICI/commun.sh"

USAGE="usage : exporter.sh fichier.dump.gpg sortie.sql.gpg sortie.xlsx.gpg"
FICHIER="${1:?$USAGE}" SQL="${2:?$USAGE}" EXCEL="${3:?$USAGE}"
URL="$(url_directe "${DATABASE_URL:?DATABASE_URL absent}")"
[ -n "${BACKUP_PASSPHRASE:-}" ] || erreur "BACKUP_PASSPHRASE absente."

{
  echo "-- KHEddAR : copie complète de la base, à exécuter dans une base PostgreSQL vide (avec PostGIS)."
  echo "CREATE EXTENSION IF NOT EXISTS postgis;"
  gpg_phrase --decrypt "$FICHIER" | pg pg_restore --no-owner --no-acl --file=- | filtrer_sql
} | chiffrer "$SQL"

# Une ligne JSON par table. Ni codes de connexion, ni secrets de double authentification, ni tables techniques.
tables="$(pg psql "$URL" -X -At -v ON_ERROR_STOP=1 -c "
  select format(
    'select jsonb_build_object(''table'', %L, ''colonnes'', %L::jsonb, ''lignes'', coalesce(jsonb_agg(to_jsonb(x) %s), ''[]''::jsonb)) from public.%I x;',
    table_name, jsonb_agg(column_name order by ordinal_position),
    case when bool_or(column_name = 'createdAt') then 'order by x.\"createdAt\" desc' else '' end, table_name)
  from information_schema.columns join information_schema.tables using (table_schema, table_name)
  where table_schema = 'public' and table_type = 'BASE TABLE'
    and table_name not in ('_prisma_migrations', 'spatial_ref_sys', 'OtpChallenge')
    and column_name not in ('totpSecretEnc', 'totpLastStep')
  group by table_name order by table_name")"
printf '%s\n' "$tables" | pg psql "$URL" -X -At -v ON_ERROR_STOP=1 -f - | python3 "$ICI/excel.py" | chiffrer "$EXCEL"

echo "Formats SQL et Excel produits."
