#!/bin/bash
# Shows the text on stdin as an error of the run. Unlike the log, these can be
# read without signing in to GitHub.
# usage: annotate.sh <title, without "," or ":">
text=$(tr -d '\r' | head -c 4000 | iconv -c -f utf-8 -t utf-8)
text=${text//'%'/%25}
echo "::error title=$1::${text//$'\n'/%0A}"
