#!/bin/sh
# A certificate for this computer's own address, for trying the microphone on a
# phone at home. The key stays in certs/, which is not kept in Git.
set -e
mkdir -p certs
address=$(ip -4 route get 192.0.2.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')
[ -f certs/cert.pem ] && openssl x509 -in certs/cert.pem -noout -checkend 86400 -checkip "$address" | grep -q "does match" && exit 0
openssl req -x509 -newkey rsa:2048 -nodes -days 90 -keyout certs/key.pem -out certs/cert.pem \
  -subj "/CN=Hifz home test" -addext "subjectAltName=IP:$address" \
  -addext "extendedKeyUsage=serverAuth" -addext "basicConstraints=critical,CA:FALSE" 2>/dev/null
chmod 600 certs/key.pem
