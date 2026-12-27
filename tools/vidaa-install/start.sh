#!/bin/sh
# Ermittelt die LAN-Adresse dieses PCs und startet den Installer im Vordergrund.
# Adresse von Hand vorgeben: HOST_IP=192.168.1.50 ./start.sh
set -e
cd "$(dirname "$0")"

if [ -z "$HOST_IP" ]; then
  HOST_IP=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
fi
if [ -z "$HOST_IP" ]; then
  echo "LAN-Adresse nicht gefunden. Aufruf: HOST_IP=<Adresse> ./start.sh" >&2
  exit 1
fi
export HOST_IP
echo "Am TV als DNS-Server eintragen: $HOST_IP"
exec docker compose up --build "$@"
