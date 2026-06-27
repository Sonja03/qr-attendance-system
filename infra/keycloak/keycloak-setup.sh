#!/usr/bin/env bash
# Podesava Keycloak klijenta za frontend aplikaciju (attendance-app) preko
# kcadm.sh CLI-a koji je ugradjen u Keycloak docker image na putanji
# /opt/keycloak/bin/kcadm.sh. Image nema curl, pa se kcadm.sh poziva unutar
# kontejnera preko "docker compose exec" umjesto direktnih REST pozivima.
#
# Realm/klijent vec moraju postojati (kreirala ih Nikolina) - ova skripta
# samo azurira redirect URI-jeve i web origins klijenta, potrebne da
# frontend (Vite/keycloak-js) moze da se prijavi sa lokalne i Wi-Fi adrese.
#
# Zahtjeva: docker compose (ili docker-compose) i pokrenut "keycloak" servis
# (docker compose up -d keycloak).
#
# Koristi env varijable iz .env (KEYCLOAK_REALM, KEYCLOAK_CLIENT_ID,
# KEYCLOAK_ADMIN, KEYCLOAK_ADMIN_PASSWORD) ako su postavljene, inace pada na
# default vrijednosti koje odgovaraju docker-compose.yml konfiguraciji.

set -euo pipefail

REALM="${KEYCLOAK_REALM:-attendance}"
CLIENT_ID="${KEYCLOAK_CLIENT_ID:-attendance-frontend}"
ADMIN_USER="${KEYCLOAK_ADMIN:-admin}"
ADMIN_PASSWORD="${KEYCLOAK_ADMIN_PASSWORD:-admin}"
SERVICE="${KEYCLOAK_SERVICE:-keycloak}"
# URL na kojem Keycloak server slusa iznutra svog kontejnera (ne sa host-a).
INTERNAL_URL="${KEYCLOAK_INTERNAL_URL:-http://localhost:8080}"
KCADM="/opt/keycloak/bin/kcadm.sh"

HOST_IP="${HOST_IP:-}"
if [ -z "${HOST_IP}" ]; then
  HOST_IP="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)' | head -n 1 || true)"
fi
if [ -z "${HOST_IP}" ]; then
  HOST_IP="localhost"
fi

REDIRECT_URIS_JSON="[\"http://localhost:5173/*\",\"https://localhost/*\",\"https://localhost:5173/*\",\"https://${HOST_IP}/*\",\"https://${HOST_IP}:5173/*\"]"
WEB_ORIGINS_JSON='["*"]'

# docker-compose.yml je u korijenu repozitorija - "cd" tamo da "docker compose"
# pronadje projekat bez obzira odakle se skripta pokrene.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}/../.."

if docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE=(docker-compose)
else
  echo "Greška: ni 'docker compose' ni 'docker-compose' nisu dostupni." >&2
  exit 1
fi

kcadm() {
  "${COMPOSE[@]}" exec -T "${SERVICE}" "${KCADM}" "$@"
}

echo "Prijava na Keycloak admin CLI (${INTERNAL_URL}) unutar '${SERVICE}' kontejnera..."
if ! kcadm config credentials \
  --server "${INTERNAL_URL}" \
  --realm master \
  --user "${ADMIN_USER}" \
  --password "${ADMIN_PASSWORD}"; then
  echo "Greška: neuspjela prijava na Keycloak admin CLI. Provjerite da li je kontejner '${SERVICE}' pokrenut (docker compose up -d keycloak) i da li su kredencijali (${ADMIN_USER}) tačni." >&2
  exit 1
fi

echo "Traženje klijenta '${CLIENT_ID}' u realm-u '${REALM}'..."
CLIENT_UUID="$(kcadm get clients -r "${REALM}" -q clientId="${CLIENT_ID}" --fields id --format csv --noquotes | tr -d '\r')"

if [ -z "${CLIENT_UUID}" ]; then
  echo "Greška: klijent '${CLIENT_ID}' nije pronađen u realm-u '${REALM}'. Provjerite da je Nikolina kreirala klijenta." >&2
  exit 1
fi

echo "Ažuriranje redirect URI-jeva i web origins za klijenta '${CLIENT_ID}' (${CLIENT_UUID})..."
kcadm update "clients/${CLIENT_UUID}" -r "${REALM}" \
  -s "redirectUris=${REDIRECT_URIS_JSON}" \
  -s "webOrigins=${WEB_ORIGINS_JSON}"

echo "Klijent '${CLIENT_ID}' uspješno ažuriran. Trenutna konfiguracija:"
kcadm get "clients/${CLIENT_UUID}" -r "${REALM}" --fields redirectUris,webOrigins
