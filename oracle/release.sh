#!/usr/bin/env bash
# Local release procedure for the authorized operator of the Open QR Studio OCI VM.
# Run from a trusted checkout on that VM. Requires existing Docker access.
set -euo pipefail
cd "$(dirname "$0")/.."
git diff --quiet && git diff --cached --quiet || { echo "Use a clean release checkout"; exit 1; }
release="$(git rev-parse --short=12 HEAD)"
image="open-qr-studio:$release"
live=open-qr-api
candidate=open-qr-studio-validation
backup="open-qr-api-previous-$release"
if docker container inspect "$candidate" >/dev/null 2>&1 || docker container inspect "$backup" >/dev/null 2>&1; then
  echo "A validation or rollback container already exists; inspect it before retrying."
  exit 1
fi
docker info >/dev/null
docker build -f oracle/Dockerfile -t "$image" .
test_release() {
  local container="$1"
  for attempt in $(seq 1 20); do
    if docker exec "$container" node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
      docker exec -i "$container" node --input-type=module - http://127.0.0.1:8080 < oracle/smoke-test.mjs
      return
    fi
    sleep 2
  done
  return 1
}
docker run -d --name "$candidate" --memory 512m --cpus 0.75 --pids-limit 128 --cap-drop ALL --security-opt no-new-privileges "$image"
if ! test_release "$candidate"; then
  docker logs --tail 100 "$candidate" || true
  docker rm -f "$candidate"
  echo "Candidate failed; existing API unchanged."
  exit 1
fi
docker rm -f "$candidate"
if ! docker container inspect "$live" >/dev/null 2>&1; then
  echo "Expected existing QR container not found; no service replaced."
  exit 1
fi
old_image="$(docker inspect --format '{{.Config.Image}}' "$live")"
case "$old_image" in open-qr-api|open-qr-api:*|open-qr-studio:*) ;; *) echo "Unexpected existing image: $old_image"; exit 1;; esac
echo "Candidate passed. Replacing Open QR Studio container."
docker stop "$live"
docker rename "$live" "$backup" || { docker start "$live"; exit 1; }
rollback() {
  docker rm -f "$live" >/dev/null 2>&1 || true
  docker rename "$backup" "$live"
  docker start "$live"
  echo "Previous release restored."
}
if ! docker run -d --name "$live" --restart unless-stopped --memory 512m --cpus 0.75 --pids-limit 128 --cap-drop ALL --security-opt no-new-privileges -p 80:8080 "$image"; then
  rollback
  exit 1
fi
if ! test_release "$live"; then
  docker logs --tail 100 "$live" || true
  rollback
  exit 1
fi
echo "Release $release passed. Previous stopped container retained: $backup"
