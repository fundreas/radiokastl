#!/bin/sh
# Startet DNS (dnsmasq) und den Webserver für die Installer-Seite.
set -e

if [ -z "$HOST_IP" ]; then
  echo "HOST_IP fehlt (LAN-Adresse des PCs, siehe .env)" >&2
  exit 1
fi
UPSTREAM_DNS="${UPSTREAM_DNS:-1.1.1.1}"

# Selbstsigniertes Zertifikat für vidaahub.com, bei jedem Start neu.
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 30 \
  -keyout /tmp/key.pem -out /tmp/cert.pem \
  -subj "/CN=vidaahub.com" \
  -addext "subjectAltName=DNS:vidaahub.com,DNS:www.vidaahub.com" 2>/dev/null

# vidaahub.com (samt Subdomains) zeigt auf den PC, alles andere geht an den echten DNS.
# --interface schaltet "nur lokale Subnetze" ab, sonst bekäme der TV keine Antwort.
dnsmasq --keep-in-foreground --no-resolv --no-hosts --interface=eth0 \
  --server="$UPSTREAM_DNS" \
  --address="/vidaahub.com/$HOST_IP" \
  --log-queries --log-facility=- &

echo "DNS:  vidaahub.com -> $HOST_IP (Rest über $UPSTREAM_DNS)"
echo "Am TV als DNS-Server eintragen: $HOST_IP"
exec python3 -u server.py
