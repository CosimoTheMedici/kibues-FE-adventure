#!/usr/bin/env bash
# Encrypted database backup.  Usage: BACKUP_PASSPHRASE='long secret' ./scripts/backup.sh [outdir]
# Restore: openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in file.sql.enc | mysql -u ... ledger
set -euo pipefail
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE (keep it somewhere safe, separate from the server)}"
out="${1:-backups}"; mkdir -p "$out"; chmod 700 "$out"
f="$out/ledger-$(date +%Y%m%d-%H%M%S).sql.enc"
mysqldump --single-transaction -h "${DB_HOST:-127.0.0.1}" -u "${DB_USER:-ledger}" -p"${DB_PASSWORD:-}" "${DB_NAME:-ledger}" \
 | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$f"
chmod 600 "$f"; echo "Wrote $f"
