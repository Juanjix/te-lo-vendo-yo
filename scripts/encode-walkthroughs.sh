#!/usr/bin/env bash
# Encodes the JPEG frames captured by tests/e2e/evidence-rfc-002-1.spec.ts into MP4 walkthroughs.
set -euo pipefail
dir="evidence/rfc-002.1/after/video"
ffmpeg -y -loglevel error -framerate 5 -i "$dir/smart-listing-390/frame-%04d.jpg" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p "$dir/smart-listing-390.mp4"
ffmpeg -y -loglevel error -framerate 20 -i "$dir/motion-lab-1440/frame-%04d.jpg" -vf "scale=1280:-2" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p "$dir/motion-lab-1440.mp4"
rm -rf "$dir/smart-listing-390" "$dir/motion-lab-1440"
ls -la "$dir"
