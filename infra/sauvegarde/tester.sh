#!/usr/bin/env bash
# Test aller-retour, lancé par la CI : sauvegarde, restauration, comparaison des données.
#   DATABASE_URL = base migrée avec des données ; une seconde base est créée sur le même serveur.
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
source "$ICI/commun.sh"

SOURCE="$(url_directe "$DATABASE_URL")"
COPIE="$(printf '%s' "$SOURCE" | sed -E 's#(://[^/]+/)[^?]+#\1kheddar_copie#')"
TMP="$(mktemp -d)"
trap 'psql "$SOURCE" -X -q -c "drop database if exists kheddar_copie" -c "drop database if exists kheddar_copie_sql" || true; rm -rf "$TMP"' EXIT
export BACKUP_PASSPHRASE="phrase de test assez longue"
psql "$SOURCE" -X -q -c 'drop database if exists kheddar_copie' -c 'create database kheddar_copie'

echo "0. le marqueur interne pg_attver est retiré, et lui seul"
attendu='ALTER TABLE ONLY public."User" ALTER COLUMN phone SET (n_distinct=5);'
obtenu="$(printf '%s\n' 'ALTER TABLE ONLY public."User" ALTER COLUMN phone SET (pg_attver=67366856);' "$attendu" | filtrer_sql)"
[ "$obtenu" = "$attendu" ] || erreur "filtre pg_attver incorrect : $obtenu"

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
contenu() { pg_dump "$1" --schema=public --no-owner --no-acl --exclude-table-data='public."OtpChallenge"' | filtrer_sql | grep -vE '^\\(un)?restrict ' | LC_ALL=C sort; }
diff <(contenu "$SOURCE") <(contenu "$COPIE") > "$TMP/diff" || { head -20 "$TMP/diff"; erreur "la copie diffère de l'original"; }

echo "5. formats SQL et Excel"
DATABASE_URL="$COPIE" "$ICI/exporter.sh" "$TMP/base.dump.gpg" "$TMP/base.sql.gpg" "$TMP/base.xlsx.gpg"
DEPUIS_SQL="${COPIE/kheddar_copie/kheddar_copie_sql}"
psql "$SOURCE" -X -q -c 'drop database if exists kheddar_copie_sql' -c 'create database kheddar_copie_sql'
gpg_phrase --decrypt "$TMP/base.sql.gpg" | psql "$DEPUIS_SQL" -X -q -v ON_ERROR_STOP=1 --single-transaction > /dev/null
diff <(contenu "$SOURCE") <(contenu "$DEPUIS_SQL") > "$TMP/diff" || { head -20 "$TMP/diff"; erreur "le fichier SQL diffère de l'original"; }
gpg_phrase --decrypt "$TMP/base.xlsx.gpg" > "$TMP/base.xlsx"
python3 - "$TMP/base.xlsx" "$(psql "$SOURCE" -X -At -c 'select count(*) from "Product"')" <<'PY'
import re, sys, zipfile
import xml.etree.ElementTree as ET
z = zipfile.ZipFile(sys.argv[1])
noms = re.findall(r'<sheet name="([^"]+)"', z.read("xl/workbook.xml").decode())
feuilles = {n: ET.fromstring(z.read(f"xl/worksheets/sheet{i}.xml")) for i, n in enumerate(noms, 1)}
lignes = len(feuilles["Produits"].findall(".//{*}row")) - 1
assert lignes == int(sys.argv[2]), f"{lignes} produits dans Excel, {sys.argv[2]} dans la base"
tout = b"".join(z.read(n) for n in z.namelist())
assert b"totpSecretEnc" not in tout and "OtpChallenge" not in noms, "donnée secrète dans le fichier Excel"
PY

echo "6. une base non vide est refusée"
if DATABASE_URL="$COPIE" "$ICI/restaurer.sh" "$TMP/base.dump.gpg" 2>/dev/null; then erreur "une base non vide a été écrasée"; fi
echo "Sauvegarde et restauration : OK"
