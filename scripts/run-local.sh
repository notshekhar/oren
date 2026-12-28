#!/usr/bin/env bash
# Starts oren from source, with the animals of the pet-engine folder beside this one.
#   scripts/run-local.sh
# Its threads and settings are in ~/.oren-local, so an installed oren keeps its own.
set -euo pipefail

oren="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUN_VERSION="1.5.0"

engine="${PET_ENGINE:-$oren/../pet-engine}"
[ -f "$engine/package.json" ] || { echo "There is no pet-engine at $engine" >&2; exit 1; }
engine="$(cd "$engine" && pwd)"
if [ "$(uname -s)" = "Darwin" ] && ! xcode-select -p >/dev/null 2>&1; then
  echo "This needs Apple's command line tools. Run: xcode-select --install" >&2
  exit 1
fi

# The one it was made with, whatever else is installed. It stays in this folder.
if [ "$(bun --version 2>/dev/null || true)" != "$BUN_VERSION" ]; then
  tools="$oren/node_modules/.tools"
  if [ "$("$tools/node_modules/.bin/bun" --version 2>/dev/null || true)" != "$BUN_VERSION" ]; then
    command -v npm >/dev/null || { echo "This needs Bun $BUN_VERSION: https://bun.sh" >&2; exit 1; }
    echo "Getting Bun $BUN_VERSION"
    npm install --silent --no-save --prefix "$tools" "bun@$BUN_VERSION"
  fi
  export PATH="$tools/node_modules/.bin:$PATH"
fi

cd "$oren"
bun install --frozen-lockfile || echo "Going on with what is installed"
# In place of the released one. `bun install --force` puts that back.
for app in desktop web zoomies; do
  mkdir -p "apps/$app/node_modules"
  rm -rf "apps/$app/node_modules/pet-engine"
  ln -s "$engine" "apps/$app/node_modules/pet-engine"
done

left_out=()
command -v zig >/dev/null || { left_out+=(ears); echo "No Zig here, so the pets will not hear music."; }
command -v go >/dev/null || { left_out+=(tailnet); echo "No Go here, so there is no built-in Tailscale."; }
export OREN_LEAVE_OUT="$(IFS=,; echo "${left_out[*]-}")"
export OREN_HOME="${OREN_HOME:-$HOME/.oren-local}"
mkdir -p "$OREN_HOME"

echo "In oren: Settings, Pet, switch it on, and pick the capybara and the koala. Ctrl+C here ends it."
exec bun run dev
