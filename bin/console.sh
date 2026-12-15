#!/bin/sh
# Pilotage du site en Docker.
# Port : variable PORT (ou fichier .env), 8080 par défaut.
set -eu
cd "$(dirname "$0")/.."

port() {
  echo "${PORT:-$(sed -n 's/^PORT=//p' .env 2>/dev/null | tail -n1 | grep . || echo 8080)}"
}

usage() {
  cat <<USAGE
Usage : bin/console.sh <commande> [options docker compose]

  up        construit l'image et démarre en arrière-plan
  down      arrête et supprime le conteneur
  restart   reconstruit et redémarre (down + up)
  logs      suit les logs
  status    état du conteneur
USAGE
}

cmd="${1:-}"
[ $# -gt 0 ] && shift

case "$cmd" in
  up)      docker compose up -d --build "$@"; echo "→ http://localhost:$(port)" ;;
  down)    docker compose down "$@" ;;
  restart) docker compose down; docker compose up -d --build "$@"; echo "→ http://localhost:$(port)" ;;
  logs)    docker compose logs -f "$@" ;;
  status)  docker compose ps "$@" ;;
  -h|--help|help|"") usage ;;
  *) echo "Commande inconnue : $cmd" >&2; usage >&2; exit 1 ;;
esac
