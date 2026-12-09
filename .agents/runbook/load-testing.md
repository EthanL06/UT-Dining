# Load testing

1. `scripts/load/` holds a k6 script that plays app opens, votes and website visits against hosted dev only (`scripts/load/README.md` has the traffic model and costs).
2. Run the **Load test (dev)** workflow with `smoke` first. `peak` (10x, about 300 MB of dev egress) and `stress` (up to 40x, about 650 MB) need Ethan's OK each time, and never on production.
3. The run cleans up after itself (voters, `loadtest-` devices). Read the report in the run summary and put new findings in an issue.
