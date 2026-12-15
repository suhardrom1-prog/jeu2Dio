#!/bin/sh
# Symbiose.io - serveur local (Linux / Mac / Chromebook avec Linux activé)
cd "$(dirname "$0")/.." || exit 1

if command -v node >/dev/null 2>&1; then
  NODE_CMD="node"
elif [ -x "./portable/node/bin/node" ]; then
  NODE_CMD="./portable/node/bin/node"
else
  echo ""
  echo " [!] Node.js introuvable."
  echo "     Telecharge Node.js sur https://nodejs.org/fr/download"
  echo "     et place le dossier extrait dans portable/node"
  echo "     (guide complet dans portable/README.md)"
  echo ""
  exit 1
fi

echo " Demarrage de Symbiose.io sur http://localhost:3000 ..."
( sleep 1; xdg-open http://localhost:3000 2>/dev/null || open http://localhost:3000 2>/dev/null ) &
exec "$NODE_CMD" server/index.js
