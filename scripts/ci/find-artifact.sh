#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 3 ]]; then
  echo "Usage: scripts/ci/find-artifact.sh <artifact name> <branch> <workflow path>" >&2
  echo "Prints '<artifact id> <run id>' of the newest unexpired artifact with that name that a push or" >&2
  echo "workflow_dispatch run of the workflow on that branch of this repository uploaded, or nothing." >&2
  exit 2
fi

NAME="$1"
BRANCH="$2"
WORKFLOW="$3"
REPO="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is not set}"

CANDIDATES="$(gh api "repos/$REPO/actions/artifacts?name=$NAME&per_page=30" --jq '
  .artifacts
  | sort_by(.created_at) | reverse
  | .[]
  | select(.expired | not)
  | select(.workflow_run.head_branch == "'"$BRANCH"'")
  | select(.workflow_run.repository_id == .workflow_run.head_repository_id)
  | "\(.id) \(.workflow_run.id)"')"

while read -r artifact run; do
  [[ -n "$artifact" ]] || continue
  RUN_INFO="$(gh api "repos/$REPO/actions/runs/$run" --jq '"\(.event) \(.path)"')"
  read -r event path <<<"$RUN_INFO"
  if [[ ("$event" == push || "$event" == workflow_dispatch) && "$path" == "$WORKFLOW"* ]]; then
    echo "$artifact $run"
    exit 0
  fi
done <<<"$CANDIDATES"
