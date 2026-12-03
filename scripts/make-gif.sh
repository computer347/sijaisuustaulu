#!/usr/bin/env bash
# Records the walkthrough with Playwright and turns it into docs/walkthrough.gif (needs ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf test-results/walkthrough
npx playwright test --config scripts/walkthrough.config.ts
video=$(find test-results/walkthrough -name '*.webm' | head -1)
ffmpeg -y -loglevel error -i "$video" -vf "fps=6,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" docs/walkthrough.gif
ls -lh docs/walkthrough.gif
