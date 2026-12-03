#!/usr/bin/env bash
# Local-only helper: prepares a PostgreSQL instance inside WSL for RINKLY development.
set -euo pipefail

sudo pg_ctlcluster 16 main start || true

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='rinkly'" | grep -q 1; then
  sudo -u postgres psql -c "CREATE ROLE rinkly LOGIN PASSWORD 'rinkly' CREATEDB"
fi

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='rinkly'" | grep -q 1; then
  sudo -u postgres psql -c "CREATE DATABASE rinkly OWNER rinkly"
fi

if ! grep -q "0.0.0.0/0 scram-sha-256" /etc/postgresql/16/main/pg_hba.conf; then
  echo "host all all 0.0.0.0/0 scram-sha-256" | sudo tee -a /etc/postgresql/16/main/pg_hba.conf >/dev/null
fi

sudo sed -i "s/^#listen_addresses = 'localhost'/listen_addresses = '*'/" /etc/postgresql/16/main/postgresql.conf
sudo pg_ctlcluster 16 main restart

echo "WSL_IP=$(hostname -I | awk '{print $1}')"
pg_lsclusters
