#!/usr/bin/env bash
# Esegue uno script Blender senza finestra: run.sh <script.py> <cartella_di_uscita> [altri argomenti]
# BLENDER si può cambiare dall'ambiente; di default la 5.3 installata.
set -euo pipefail
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
[ $# -ge 2 ] || { echo "uso: run.sh <script.py> <cartella_di_uscita>" >&2; exit 2; }
script="$1"; shift
mkdir -p "$1"
exec "$BLENDER" --background --factory-startup --python-exit-code 1 --python "$script" -- "$@"
