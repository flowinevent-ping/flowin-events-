#!/usr/bin/env bash
# Test LOCAL de sql/2026-12-03-jeffrey-export.sql sur une base jetable (flwe_test).
# Ne touche jamais la vraie base. Demande un Postgres local démarré.
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
BASE="${1:-flwe_test}"
CMD="psql -X -q -v ON_ERROR_STOP=1"
if [ "$(id -u)" = "0" ]; then SU="su postgres -c"; else SU="bash -c"; fi
$SU "$CMD -d postgres -c 'drop database if exists $BASE' -c 'create database $BASE'" 2>&1 | grep -v NOTICE || true
$SU "$CMD -d $BASE -v fichier='$ICI/../2026-12-03-jeffrey-export.sql' -f '$ICI/2026-12-03-jeffrey-export.test.sql'"
$SU "$CMD -d postgres -c 'drop database if exists $BASE'"
