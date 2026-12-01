/**
 * 组件目录快照。数据由 `node scripts/build-component-catalog.mjs` 生成到
 * src/data/component-catalog-snapshot.json，请勿手改；这里只负责读并冻结。
 *
 * 每条都记着来源 URL 与抓取日期。kind 三种：`registry` 来自源站的 shadcn 风格
 * registry.json，`sitemap` 来自 sitemap.xml 里的组件文档页路径，`curated-list`
 * 来自站方自己的目录容器（声明在采集脚本的 CURATED_LISTS 里）。
 *
 * `dropped` 是故意没算进来的名字与理由（site-shell / doc-page / variant /
 * duplicate / other-host），复核时先看这一栏。`sources` 只记与 `source` 不同
 * 的名字；没列在里面的名字，出处就是 `source`。没有采到的条目不在这里，浮窗里
 * 的「组件」一行就不渲染——不写「源站未列目录」这种占位。
 */
import snapshot from '../data/component-catalog-snapshot.json' with { type: 'json' }

const deepFreeze = (value) => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child)
    Object.freeze(value)
  }
  return value
}

export const CATALOG_SNAPSHOT = deepFreeze(snapshot)

export function snapshotNames(entryId) {
  return CATALOG_SNAPSHOT[entryId]?.names ?? null
}
