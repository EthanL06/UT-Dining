#!/usr/bin/env bash
set -euo pipefail

workflow="${1:?usage: scrape-fresh.sh <workflow file> <run id> <hours>}"
self="${2:?usage: scrape-fresh.sh <workflow file> <run id> <hours>}"
hours="${3:?usage: scrape-fresh.sh <workflow file> <run id> <hours>}"
repo="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY must be set}"
job="${SCRAPE_JOB_NAME:-Scrape and upload}"

cutoff="$(date -u -d "$hours hours ago" +%Y-%m-%dT%H:%M:%SZ)"

candidates="$(
  gh api "repos/$repo/actions/workflows/$workflow/runs?per_page=30" |
    jq -r --arg cutoff "$cutoff" --argjson self "$self" '
      .workflow_runs[]
      | select(.id < $self and .created_at >= $cutoff and .display_title == "Scrape menus")
      | select(.status != "completed" or .conclusion == "success")
      | .id'
)"

for run in $candidates; do
  state="$(
    gh api "repos/$repo/actions/runs/$run/jobs" |
      jq -r --arg job "$job" '
        [.jobs[] | select(.name == $job)
          | select((.status != "completed") or (.conclusion == "success"))]
        | length'
  )"
  if [[ "$state" != 0 ]]; then
    echo "Run $run already scraped menus within the last $hours hours."
    echo "fresh=true" >>"${GITHUB_OUTPUT:-/dev/stdout}"
    exit 0
  fi
done

echo "No full scrape within the last $hours hours."
echo "fresh=false" >>"${GITHUB_OUTPUT:-/dev/stdout}"
