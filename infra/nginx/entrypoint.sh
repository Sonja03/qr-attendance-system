#!/bin/sh
set -e

CERT_DIR=/etc/nginx/certs
HOST_IP="${HOST_IP:-192.168.100.166}"

if [ ! -f "$CERT_DIR/cert.pem" ]; then
    echo "Generisanje self-signed certifikata za IP: $HOST_IP ..."
    mkdir -p "$CERT_DIR"
    openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
        -keyout "$CERT_DIR/key.pem" \
        -out    "$CERT_DIR/cert.pem" \
        -subj   "/CN=local-dev" \
        -addext "subjectAltName=IP:${HOST_IP},IP:127.0.0.1,DNS:localhost"
    echo "Certifikat kreiran."
fi

exec nginx -g 'daemon off;'
