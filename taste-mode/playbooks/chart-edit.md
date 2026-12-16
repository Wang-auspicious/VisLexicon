# Rebuild a chart

Search with fields, comparisons and the important distinction. Differentiating totals, shares, deltas and uncertainty matters more than matching a palette. Retrieve several plausible forms first. Check suitability before composing a single chart with small multiples or explanatory notes.

```text
plan science "不同规模组的内部占比" "排出构成变动的来源" "上下两期的差值"
get ID
make ID first
make ID final input/edited.json
```

Use the editable.json emitted by the first export as the input schema. Transfer the real dataset without inventing observations or suppressing an awkward point. Adapt data, title, subtitle, units, footnotes, legend and domains together. Review reviewLabels and map any static label to its replacement in spec.labels. Recompute all business conclusions and handle missing values. Incorrect formulas require editing the generated chart.mjs. Compare the generated SVG and editable PPTX against an independent re-aggregation.

Deliver the chart source and the actual edited data. Render at presentation size and half size. Check cropped labels, color contrast, axis direction, ordering, rounding and nonzero baselines. Use only the treatments the data supports.
