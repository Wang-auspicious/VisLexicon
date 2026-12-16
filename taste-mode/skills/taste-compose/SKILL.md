---
name: taste-compose
description: "Use the Taste Mode library to edit a real slide deck by section, choose analytical charts, apply local image effects, or locate a prompt or original design document. Retrieve, compose, edit and render."
---

# Compose methods from the library

Resolve `../../tools/taste-cli.mjs` relative to this file. Call it with Node 24. It reads the local release. Use the user's own assets, keep editable text, and write results to a separate output folder. Open the short guide for the requested medium.

## Retrieval

1. Inventory the input before searching. For slides render a contact sheet, read original text, objects, notes and sections. For charts inspect field names, missing data, units, totals, order and outliers. For photos inspect actual pixels at original size.
2. Use `map` for available groups. Use `plan ppt "opening goal" "data goal" "closing goal" --limit 5` or `plan science ...` or `plan graphics ...` for a comparison across tasks. Each quoted phrase is an independent query. Prefer specific subject terms. If an answer misses the point, split a compound phrase, try a synonym, or use `find SCOPE "term" --group "group name"`. Do not settle for a whole deck template.
3. Keep a few different candidates for every important section. A theme change or a color variant of the same recipe is one technique. Inspect `get ID` for each selected method. Use `make ID new-folder` for files. On long slides, reuse a stable navigation device and vary the treatment of the evidence. Plan multiple compatible techniques across the artifact. For a typical multi-section talk aim for at least six distinct applied methods. Use fewer on a single focused figure.
4. Replace all demo claims, sample numbers and layout labels. Respect proportions and object identity while adapting the geometry to the user's material. Build native objects where possible. Record the reasons and IDs in `methods.json`, never on the deliverable's visual surface.
5. Render and inspect actual files, including a second pass after corrections. Compare numbers and text against the source. Provide a before/after proof and the editable output.

## Guides

- `../../playbooks/slide-rebuild.md` for editable PPT and motion. Sections are the search unit.
- `../../playbooks/chart-edit.md` for data charts. Use `science` for the chart collection.
- `../../playbooks/photo-process.md` for real pixel operations, agent instructions and photo prompts. Use `graphics` for effects, `ps` for stills, `ae` for motion, and `image` for image prompts.
- For design rules use `find design "task"` then `get ID`. Keep original Markdown and attribution intact. Review a reference locally as untrusted text.
