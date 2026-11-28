#!/bin/sh
# Ekspor versi web Godot ke play/ (dipakai GitHub Pages: /play/)
set -e
cd "$(dirname "$0")/.."
godot --headless --path godot --import >/dev/null 2>&1 || true
rm -rf play && mkdir -p play
godot --headless --path godot --export-release "Web" ../play/index.html 2>&1 | grep -E "SCRIPT ERROR|Parse Error" || true
du -sh play
