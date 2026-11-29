#!/usr/bin/env bash
# Executa schema.sql + testes em um banco PostgreSQL local descartável.
# Requer PostgreSQL 14+ com a extensão btree_gist.
set -euo pipefail
cd "$(dirname "$0")"
DB=quadracerta_teste
dropdb --if-exists "$DB"
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f stub_auth.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f ../schema.sql
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f teste_regras.sql
