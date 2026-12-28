#!/bin/bash
# Shows why the Gradle build failed.
# usage: report-build.sh <Gradle's output>
annotate="$(dirname "$0")/annotate.sh"

errors=$(grep -iE -A2 '^e: |(^|[^a-z])error: ' "$1" | head -40)
reason=$(sed -n '/^\* What went wrong/,/^\* Try/p' "$1" | grep -v '^\* Try')

[ -n "$errors" ] && bash "$annotate" "Build errors" <<< "$errors"
# without a reason, Gradle was stopped, for example by a lack of memory
bash "$annotate" "Why Gradle failed" <<< "${reason:-$(tail -40 "$1")}"
