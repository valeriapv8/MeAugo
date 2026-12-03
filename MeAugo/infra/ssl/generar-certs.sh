#!/bin/sh
set -eu
umask 077

ca=/salida/ca
salida=/salida
mkdir -p "$ca"
nuevo=$(mktemp -d "$salida/.tls.XXXXXXXX")
trap 'rm -rf "$nuevo"' EXIT

if [ ! -e "$ca/ca.key" ] && [ ! -e "$ca/ca.crt" ]; then
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out "$nuevo/ca.key"
  openssl req -x509 -new -key "$nuevo/ca.key" -sha256 -days 3650 \
    -subj '/CN=MeAugo CA Local' -addext 'basicConstraints=critical,CA:TRUE' \
    -addext 'keyUsage=critical,keyCertSign,cRLSign' -out "$nuevo/ca.crt"
  mv "$nuevo/ca.key" "$nuevo/ca.crt" "$ca/"
fi
test -s "$ca/ca.key" && test -s "$ca/ca.crt"
openssl x509 -in "$ca/ca.crt" -noout -checkend 86400

if [ ! -e "$salida/fullchain.pem" ] && [ ! -e "$salida/privkey.pem" ]; then
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$nuevo/privkey.pem"
  openssl req -new -key "$nuevo/privkey.pem" -subj '/CN=meaugo.test' -out "$nuevo/servidor.csr"
  cat > "$nuevo/ext" <<'EOF'
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:meaugo.test,DNS:admin.meaugo.test,DNS:api.meaugo.test,DNS:media.meaugo.test
EOF
  openssl x509 -req -in "$nuevo/servidor.csr" -CA "$ca/ca.crt" -CAkey "$ca/ca.key" \
    -days 365 -sha256 -extfile "$nuevo/ext" -out "$nuevo/fullchain.pem"
  openssl verify -purpose sslserver -CAfile "$ca/ca.crt" "$nuevo/fullchain.pem"
  mv "$nuevo/privkey.pem" "$nuevo/fullchain.pem" "$salida/"
fi
test -s "$salida/privkey.pem" && test -s "$salida/fullchain.pem"
openssl pkey -in "$salida/privkey.pem" -pubout -out "$nuevo/clave.pub"
openssl x509 -in "$salida/fullchain.pem" -pubkey -noout > "$nuevo/cert.pub"
cmp -s "$nuevo/clave.pub" "$nuevo/cert.pub"
for dominio in meaugo.test admin.meaugo.test api.meaugo.test media.meaugo.test; do
  openssl verify -purpose sslserver -verify_hostname "$dominio" -CAfile "$ca/ca.crt" "$salida/fullchain.pem"
done
