# Treat the source photo

Use the local bridge. Read the photo and preserve the original. Search the intended structure, texture and light separately.

```text
plan graphics "照片构图与切片" "逆光柔光" "细微颗粒"
find graphics "版画网点" --format studio
get ID
make ID recipe
apply ID original.png rendered
apply ID original.png alternative settings.json
```

When interactive is true the library exposes the actual effect engine. Inspect controls including min, max, unit and default. Use the values from editable.json as the starting point. A single settings file contains a values array and optional text or phase from 0 to 1. For ordered compositing, use a steps array. Each step contains the full published ID and an optional values array. Apply a subtle first operation, inspect its PNG, and add a second only when it has a different purpose. Every stage uses the previous result. The final PNG and each intermediate file preserve the input dimensions. Keep the original source and the exact settings.

Image rendering uses local Chromium via playwright-core. It accepts JPG, PNG and WebP. Motion recipes export a still frame at phase for inspection. A video requires a complete loop rendered over time. Instruction-only results have no local renderer. Distinguish these honestly. For a text-to-image prompt use find image and get ID. Do not improvise source attribution or replace a supplied subject with a different one. Deliver editable steps and a same-size before/after.
