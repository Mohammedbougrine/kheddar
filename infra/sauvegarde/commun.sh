# Fonctions partagées par les scripts de sauvegarde (à charger avec « source »).

erreur() { echo "ERREUR : $*" >&2; exit 1; }

# pg_dump exige une connexion directe : on retire le « -pooler » de Neon
# et les paramètres propres à Prisma, que les outils PostgreSQL refusent.
url_directe() {
  printf '%s' "$1" | sed -E \
    -e 's/-pooler\././' \
    -e 's/([?&])(schema|pgbouncer|connection_limit|pool_timeout)=[^&]*/\1/g' \
    -e 's/&+/\&/g' -e 's/\?&/?/' -e 's/[?&]$//'
}

# Les outils doivent être au moins aussi récents que le serveur. Si PG_IMAGE est défini,
# ils viennent de cette image Docker, sinon de la machine.
pg() {
  if [ -n "${PG_IMAGE:-}" ]; then
    docker run --rm -i --network host "$PG_IMAGE" "$@"
  else
    "$@"
  fi
}

# gpg, avec la phrase secrète lue sur un descripteur (jamais visible dans la liste des processus).
gpg_phrase() {
  gpg --batch --yes --quiet --no-symkey-cache --pinentry-mode loopback --passphrase-fd 3 "$@" \
    3< <(printf '%s' "$BACKUP_PASSPHRASE")
}

# Chiffre l'entrée standard vers un fichier, écrit d'un seul coup une fois complet.
chiffrer() {
  gpg_phrase --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 \
    --compress-algo "${COMPRESSION:-zlib}" --output "$1.partiel" && mv "$1.partiel" "$1"
}

# Image Docker PostGIS de la même version majeure que le serveur (utilisée par les workflows).
image_pour() {
  local version
  version="$(psql "$(url_directe "$1")" -X -At -c 'show server_version_num')" || return 1
  case "${version:0:2}" in
    16|17) echo "postgis/postgis:${version:0:2}-3.5" ;;
    18) echo "postgis/postgis:18-3.6" ;;
    *) echo "version PostgreSQL non prévue : $version" >&2; return 1 ;;
  esac
}

# Rend le SQL d'une sauvegarde restaurable partout :
# - le schéma public existe déjà dans une base neuve ;
# - pg_attver est un marqueur interne des versions récentes de PostgreSQL (dont Neon), posé sur les
#   colonnes modifiées. Un pg_dump plus ancien le recopie et un serveur plus ancien le refuse.
#   Il ne contient aucune donnée.
filtrer_sql() {
  sed -E \
    -e '/^CREATE SCHEMA public;$/d' \
    -e '/^ALTER TABLE ONLY .+ ALTER COLUMN .+ SET \(pg_attver=[0-9]+\);$/d'
}
