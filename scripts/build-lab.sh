#!/bin/bash
set -eu
cp index.html index.html.original
trap 'mv index.html.original index.html' EXIT
sed -i 's/Deutsch Fluency/Speech Lab/g;s|src/main.tsx|src/main-lab.tsx|' index.html
npx vite build --config vite.lab.ts
cp scripts/credits.txt dist/
