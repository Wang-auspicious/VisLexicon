# Taste Mode

This checkout includes a small sample library. Both the website and local command line read its current catalogue. It works without a model key. No user material needs to be sent outside the machine.

With Node.js 24 and this project's dependencies installed, try the following commands at the repository root.

```sh
node taste-mode/tools/taste-cli.mjs map
node taste-mode/tools/taste-cli.mjs plan ppt "高亮章节" "局部放大"
node taste-mode/tools/taste-cli.mjs find science "供应结构"
node taste-mode/tools/taste-cli.mjs get slide-chapter
node taste-mode/tools/taste-cli.mjs make slide-chapter my-first-sample
node taste-mode/tools/taste-cli.mjs make slide-chapter second-output my-first-sample/editable.json
```

Use an empty folder for every export. A photo operation needs Playwright Core and a local Chromium installation. For example, run `find graphics "照片" --format studio`, inspect the ID and use `apply ID source.jpg new-result`. A static reference with no controls supplies instructions. Only an interactive entry can render a file. Links in search results point to the corresponding public examples.

## Local Codex installation

Preview the files with `node taste-mode/scripts/install-codex.mjs --dry-run`. Remove the flag to install into the skills folder of your Codex home. A name collision with another skill or a manual edit stops the install. Keep the checkout at the same path, since the installed bridge reads it directly. Use `--dest` to test an isolated skills directory.

The stdio server uses `node mcp/server.mjs`. It exposes the library map, search, plan and get tools plus a small sample of site, component and visual vocabulary searches. File generation is a local CLI operation. The hosted site's data, unrelated desktop integrations and private ranking credentials are excluded.

For a design request, call `taste_smart_search` with the original sentence, the selected `scope` and `retrieval_mode: llm_candidates`. Check the actual evidence on each item. A control's existence does not prove that the example enables it.

Use `fast` only with permission to send the query and short candidate excerpts to the configured model. Keep `TASTE_REVIEW_API_KEY` on the server. Use the returned `continuation` for follow-ups. If the service returns local candidates, judge them in the current agent without retrying the paid request. See [setup and limits](../README.md#-启用自然语言检索).
