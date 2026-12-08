#!/bin/sh
set -eu

certificate_directory=/etc/nginx/certs
certificate_file="$certificate_directory/peerly.crt"
private_key_file="$certificate_directory/peerly.key"

mkdir -p "$certificate_directory"

if [ ! -s "$certificate_file" ] || [ ! -s "$private_key_file" ]; then
    echo "Generating a self-signed TLS certificate for local Peerly development"
    openssl req \
        -x509 \
        -nodes \
        -newkey rsa:2048 \
        -sha256 \
        -days 3650 \
        -keyout "$private_key_file" \
        -out "$certificate_file" \
        -subj "/C=FR/O=Peerly/CN=localhost" \
        -addext "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1"
    chmod 600 "$private_key_file"
fi
