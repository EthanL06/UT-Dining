#!/usr/bin/env bash
set -euo pipefail

: "${GH_REPO:?}" "${RUN_ID:?}"
MAX="${MAC_SLOTS:-3}"
WAIT_MINUTES="${MAC_SLOT_WAIT_MINUTES:-90}"
deadline=$(($(date +%s) + WAIT_MINUTES * 60))

holding() {
  gh api "repos/$GH_REPO/actions/runs/$1/jobs?per_page=100" --jq '
    ([.jobs[] | {(.name): .status}] | add // {}) as $jobs
    | if ($jobs["Take screenshots"] // "completed") != "completed"
         and ($jobs["Wait for a Mac slot"] // "completed") == "completed"
      then 1 else 0 end'
}

screenshots_on_macs() {
  local count=0 run
  for run in $(gh api "repos/$GH_REPO/actions/workflows/mobile-screenshots.yml/runs?status=in_progress&per_page=50" \
    --jq ".workflow_runs[] | select(.id != $RUN_ID) | .id"); do
    count=$((count + $(holding "$run")))
  done
  echo "$count"
}

builds_waiting() {
  local total
  if total="$(gh api "repos/$GH_REPO/actions/workflows/ios-build.yml/runs?status=queued&per_page=1" --jq '.total_count' 2>/dev/null)"; then
    echo "$total"
  else
    echo 0
  fi
}

sleep $((RANDOM % 20))
while :; do
  busy="$(screenshots_on_macs)"
  waiting="$(builds_waiting)"
  if ((busy < MAX && waiting == 0)); then
    echo "Mac slot free: $busy of $MAX screenshot runs on Macs, no iOS build waiting"
    exit 0
  fi
  if (($(date +%s) >= deadline)); then
    echo "::warning::Waited $WAIT_MINUTES min for a Mac slot ($busy screenshot runs, $waiting builds waiting); going ahead"
    exit 0
  fi
  echo "Waiting: $busy of $MAX screenshot runs on Macs, $waiting iOS builds waiting"
  sleep 60
done
