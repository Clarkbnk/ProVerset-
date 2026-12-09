#!/bin/sh
# Crée deploy/.env avec des secrets aléatoires (ne remplace jamais un .env existant).
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] && { echo ".env existe déjà : rien à faire."; exit 0; }

rand() { openssl rand -hex "$1"; }
b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

JWT_SECRET=$(rand 32)
header=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
payload=$(printf '{"role":"service_role","iss":"proversets","iat":%s}' "$(date +%s)" | b64url)
signature=$(printf '%s.%s' "$header" "$payload" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)

umask 077
cat > .env <<EOF
POSTGRES_PASSWORD=$(rand 24)
AUTHENTICATOR_PASSWORD=$(rand 24)
JWT_SECRET=$JWT_SECRET
SERVICE_ROLE_KEY=$header.$payload.$signature
GATEWAY_PORT=7080
EOF
echo ".env créé (droits 600)."
