#!/bin/sh
set -e

CERT_DIR=/etc/nginx/certs
HOST_IP="${HOST_IP:-localhost}"
HOST_IP_FILE="$CERT_DIR/host_ip"

previous_host_ip=""
if [ -f "$HOST_IP_FILE" ]; then
    previous_host_ip="$(cat "$HOST_IP_FILE")"
fi

if [ ! -f "$CERT_DIR/cert.pem" ] || [ "$previous_host_ip" != "$HOST_IP" ]; then
    echo "Generisanje self-signed certifikata za IP: $HOST_IP ..."
    mkdir -p "$CERT_DIR"
    rm -f "$CERT_DIR/cert.pem" "$CERT_DIR/key.pem"
    if [ "$HOST_IP" = "localhost" ]; then
        SAN="IP:127.0.0.1,DNS:localhost"
    else
        SAN="IP:${HOST_IP},IP:127.0.0.1,DNS:localhost"
    fi
    openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
        -keyout "$CERT_DIR/key.pem" \
        -out "$CERT_DIR/cert.pem" \
        -subj "/CN=local-dev" \
        -addext "subjectAltName=${SAN}"
    echo "$HOST_IP" > "$HOST_IP_FILE"
    echo "Certifikat kreiran."
fi

exec "$@"
