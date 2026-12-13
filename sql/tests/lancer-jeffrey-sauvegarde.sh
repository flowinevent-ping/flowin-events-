#!/usr/bin/env bash
# Test LOCAL de sql/2026-12-13-jeffrey-sauvegarde.sql sur une base jetable. Ne touche jamais la vraie base.
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
BASE="${1:-flwe_sauv_test}"
CMD="psql -X -q -v ON_ERROR_STOP=1"
if [ "$(id -u)" = "0" ]; then SU="su postgres -c"; else SU="bash -c"; fi
$SU "$CMD -d postgres -c 'drop database if exists $BASE' -c 'create database $BASE'" 2>&1 | grep -v NOTICE || true
$SU "$CMD -d $BASE -v export='$ICI/../2026-12-03-jeffrey-export.sql' -v fichier='$ICI/../2026-12-13-jeffrey-sauvegarde.sql' -v retour='$ICI/../2026-12-13-jeffrey-sauvegarde.rollback.sql' -f '$ICI/2026-12-13-jeffrey-sauvegarde.test.sql'"
$SU "$CMD -d postgres -c 'drop database if exists $BASE'"
