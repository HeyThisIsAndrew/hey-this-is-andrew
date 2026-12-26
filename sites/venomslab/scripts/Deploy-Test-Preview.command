#!/bin/zsh
# Publish the working copy to the VENOMSLAB branch preview only.
set -eu
cd "${0:A:h}/../../.."
branch=feat/venomslab-preview-dec01
if [[ "$(git branch --show-current)" != "$branch" ]]; then
  echo "Expected $branch. No upload was attempted."
  exit 1
fi
url=$(pnpm --silent cf preview-url venomslab "$branch")
pnpm cf preview venomslab "$branch"
# The working copy may contain uncommitted edits. Compare the actual hashed
# homepage module with the one served by Cloudflare before opening the page.
module=$(grep -Eo '/_astro/index\.astro_astro_type_script_index_0_lang\.[[:alnum:]_-]+\.js' sites/venomslab/dist/index.html | head -1)
[[ -n "$module" ]] || exit 1
for attempt in {1..15}; do
  html=$(curl -fsSL --max-time 10 "$url/?check=$(date +%s)" || true)
  if [[ "$html" == *"$module"* ]]; then
    echo "Verified VENOMSLAB preview: $url"
    open "$url/?intro=1"
    exit 0
  fi
  sleep 3
done
echo "Upload returned, but the latest homepage could not be verified at $url"
exit 1
