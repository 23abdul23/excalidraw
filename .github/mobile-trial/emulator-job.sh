#!/bin/bash
# Runs the start-up check, then collects screenshots. Only the check decides
# the result; the screenshots are evidence and never fail the job.
bash "$(dirname "$0")/start-app.sh"
status=$?
bash "$(dirname "$0")/screens.sh" || echo "::warning title=Screenshots::collection failed"
exit $status
