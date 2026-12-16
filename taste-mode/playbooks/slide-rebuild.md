# Editing a slide deck by section

Use the local Taste CLI. Search once for the document structure, then for each distinct reading problem. Adapt the query language to the actual input. These illustrate the granularity.

```text
plan ppt "封面标题与主视觉" "章节目录滑到下一节" "指标旁边加走势" "解释缺失值" "结尾回到下一步"
find ppt "并排布局展示三个主体" --format layout
find ppt "沿同一条轴推进时间" --format motion
get ID
make ID reference
make ID edited edited-input/interactive.json
```

Work on copies. A single page can combine a quiet framing device with a magnifier or evidence annotation. Reserve motion for the points where a viewer could lose their place. Preserve source page count when asked. Use a slide library or edit the existing file to assemble the final presentation.

The exported JSON coordinates are in points, on a 960 × 540 pt canvas. Copy editable.json to an input folder, then replace the text, crops, weights and shapes that carry the actual argument. Images are square PNG files in images/ beside the revised JSON, numbered by the original src. crop is the fraction cut off the left, top, right and bottom. Keep an offset of zero for the intended anchor and crop the other side. Recalculate long titles and annotations.

A motion example contains three ordered states. Keep the same IDs and shape types across states. A section highlight moves while the tab labels stay fixed, with a Morph transition on the destination slide. To avoid extra pages, transfer those names and coordinates to current section dividers. The single-slide exports are reusable pieces. Recombine the needed elements instead of stacking unedited sample pages. Do not carry sample business claims into the final file.

Validate the actual package, slide count, nonempty pages, font availability, clipping and overlap. If PowerPoint is available, render through the installed app and test a transition in slide show mode or export a short video. A static contact sheet does not verify animation.
