#!/usr/bin/env bash
# Runs the latest published image, going back to the previous one if the new
# one doesn't become healthy. Run every minute by excalidraw-update.timer.
set -euo pipefail

cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")"

IMAGE=${EXCALIDRAW_IMAGE:-ghcr.io/23abdul23/excalidraw:latest}
LIVE=excalidraw:live
PREVIOUS=excalidraw:previous
# id of the last image rolled back, which isn't tried again
BAD_FILE="bad-image"

exec 9>.update.lock
if ! flock -n 9; then
  echo "Another update is running"
  exit 0
fi

image_id() {
  docker image inspect --format '{{.Id}}' "$1" 2>/dev/null || true
}

start() {
  docker compose up -d --wait --wait-timeout 90
}

docker pull --quiet "$IMAGE" >/dev/null

new=$(image_id "$IMAGE")
old=$(image_id "$LIVE")
bad=$(cat "$BAD_FILE" 2>/dev/null || true)

if [[ "$new" == "$old" && -n "$(docker compose ps -q --status running)" ]]; then
  echo "Up to date"
  exit 0
fi

if [[ "$new" == "$bad" ]]; then
  echo "Skipping $new: it was rolled back (delete $BAD_FILE to try it again)"
  exit 0
fi

echo "Updating from ${old:-nothing} to $new"
docker tag "$new" "$LIVE"

if start; then
  echo "Now running $new"
  rm -f "$BAD_FILE"
  if [[ -n "$old" && "$old" != "$new" ]]; then
    # keep one older image, and drop the one before it and the bad one
    older=$(image_id "$PREVIOUS")
    docker tag "$old" "$PREVIOUS"
    for id in "$older" "$bad"; do
      if [[ -n "$id" && "$id" != "$old" && "$id" != "$new" ]]; then
        docker image rm "$id" >/dev/null 2>&1 || true
      fi
    done
  fi
  exit 0
fi

echo "$new did not become healthy" >&2
docker compose logs --tail 30 >&2 || true

if [[ -z "$old" || "$old" == "$new" ]]; then
  echo "There is no other image to go back to" >&2
  exit 1
fi

echo "Rolling back to $old" >&2
docker tag "$old" "$LIVE"
if start; then
  # the old image works here, so the new one is at fault
  echo "$new" >"$BAD_FILE"
  echo "Rolled back" >&2
else
  echo "The previous image is unhealthy too: will try again" >&2
fi
exit 1
