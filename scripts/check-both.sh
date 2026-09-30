#!/bin/sh
# Typecheck both industry flavours. The repo keeps industry-ind/ and industry-acad/;
# the workspace link `industry` (symlink) selects which one the tools compile against.
set -e
cd "$(dirname "$0")/.."
for flavour in ind acad; do
  echo "── typecheck: industry-$flavour"
  ln -sfn "industry-$flavour" industry
  npm run typecheck
done
echo "both flavours OK"
