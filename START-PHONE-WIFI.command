#!/bin/sh
cd "$(dirname "$0")" || exit 1
if command -v python3 >/dev/null 2>&1; then
  python3 start_play.py --lan --no-browser
else
  echo "Python 3.8+ is needed for the launcher. Or open MetalSug4D.html directly."
fi
printf "Press Enter to close…"
read answer
