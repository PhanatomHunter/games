#!/bin/sh
# macOS: double-click this file. Linux: run sh START-PLAY.command.
cd "$(dirname "$0")" || exit 1
if command -v python3 >/dev/null 2>&1; then
    python3 ./start_play.py
    result=$?
    if [ "$result" -ne 0 ]; then
        printf '\nPress Enter to close...'
        read -r unused
    fi
    exit "$result"
fi
printf '%s\n' 'Python 3 is required for the server launcher.' 'Install Python 3.8+ from python.org, or open CHROMABURN.html directly.'
printf 'Press Enter to close...'
read -r unused
exit 1
