#!/bin/sh
# Typecheck both industry flavours. The repo keeps industry-ind/ and industry-acad/;
# the workspace link `industry` (symlink) selects which one the tools compile against.
# The link is always restored to industry-ind on exit: later steps (CI tests, seeds)
# expect the ind flavour and its fixtures.
set -e
cd "$(dirname "$0")/.."
restore() { ln -sfn industry-ind industry; }
trap restore EXIT
for flavour in ind acad; do
  echo "── typecheck: industry-$flavour"
  ln -sfn "industry-$flavour" industry
  npm run typecheck
done
echo "both flavours OK (industry link restored to industry-ind)"
