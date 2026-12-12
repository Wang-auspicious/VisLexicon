import { useEffect, useId, useMemo, useRef, useState } from 'react'
import COLLECTIONS from '../data/collections.js'
import { displayName, englishText } from '../lib/localized-content.js'
import { MANIFESTS } from '../stages/manifests.js'
import { siteWideCounts } from '../lib/counts.js'
import { formatCheckedAt } from '../lib/site-browser.js'
import { loadPublicSiteCards } from '../lib/public-data.js'
import SiteCard from '../components/SiteCard.jsx'
import { useT, useLocale } from '../i18n.js'
import {
  HEAT_METHOD_EN,
  HEAT_METHOD_ZH,
  recommendationReasonOf,
  selectCuratorPicks,
  publishedItems,
  selectHeatRanked,
  selectRecentlyChecked,
} from '../lib/curation-selectors.js'

/* ============ 策展首页 ============
 * 策展就是罗列。首页 = 承诺句 + 一行真实数字 + 若干编辑分组的卡片墙。
 * 每组：标题 + 一句说明 + 一排卡片。卡片就是全站同一种卡。
 * 不做跨站比较、不设共同轴、不横滑、不做表格。
 *
 * 首屏不放：分类 pill 行、下拉、搜索大输入框、候选池数字、任何 `+` 结尾的数字。
 */

/** 数字位没算出来就显示破折号，不显示占位数字。 */
function Num({ value }) {
  return Number.isFinite(value) ? <strong className="vl-num">{value}</strong> : <span className="vl-num is-empty">—</span>
}

export default function Curation() {
  const t = useT()
  const locale = useLocale()
  const [state, setState] = useState({ status: 'loading', index: null, error: null })
  const [groupLimit, setGroupLimit] = useState(2)
  const nextGroup = useRef(null)
  useEffect(() => {
    const target = nextGroup.current
    if (!target || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setGroupLimit(value => Math.min(COLLECTIONS.length, value + 2))
    }, { rootMargin: '400px 0px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [state.status, groupLimit])

  useEffect(() => {
    let alive = true
    loadPublicSiteCards()
      .then((index) => alive && setState({ status: 'ready', index, error: null }))
      .catch((error) => alive && setState({ status: 'error', index: null, error }))
    return () => {
      alive = false
    }
  }, [])

  const items = useMemo(() => publishedItems(state.index?.items ?? []), [state.index])
  const counts = { ...siteWideCounts({ items, manifests: MANIFESTS }), ...state.index?.counts }
  const itemsById = useMemo(() => new Map(items.map((item) => [item.entryId, item])), [items])
  const checked = formatCheckedAt(counts.latestCheckedAt)
  const discoveryRows = useMemo(() => {
    const rows = []
    /* 热门排行：口径见 curation-selectors 的 HEAT_METHOD_*。没有服务器聚合的访问量时
     * 不编数字，改用四项本地可复算的收录信号；口径挂在标题上供核对。 */
    const heat = selectHeatRanked(items, COLLECTIONS, 6)
    const recentlyChecked = selectRecentlyChecked(items, 6)
    const recommendations = selectCuratorPicks(items, 6)
    const labels = locale === 'en'
      ? { trending: 'Trending', checked: 'Recently verified', recommended: 'Curator picks' }
      : { trending: '热门排行', checked: '最近核验', recommended: '站长推荐' }
    const heatNote = locale === 'en' ? HEAT_METHOD_EN : HEAT_METHOD_ZH
    if (heat.length) rows.push({ key: 'trending', title: labels.trending, note: heatNote, items: heat })
    if (recentlyChecked.length) rows.push({ key: 'checked', title: labels.checked, items: recentlyChecked })
    if (recommendations.length) rows.push({ key: 'recommended', title: labels.recommended, items: recommendations })
    return rows
  }, [items, locale])

  return (
    <div className="vl-curation" id="library" tabIndex="-1">
      <section className="vl-promise" aria-labelledby="vl-promise-title">
        <h2 className="vl-promise-title" id="vl-promise-title">{locale === 'en' ? 'The collection' : t('curation')}</h2>
        <p className="vl-promise-line">
          <span className="vl-promise-part">
            <Num value={counts.approvedEntries} /> {t('promiseSites')}
          </span>
          <span className="vl-promise-part">
            <Num value={counts.atlasTermsOnStage} /> {t('promiseTerms')} <Num value={counts.stages} /> {t('promiseStages')}
          </span>
          <span className="vl-promise-part">
            {t('promiseChecked')}{' '}
            {checked ? (
              <time className="x-mono" dateTime={checked}>{checked}</time>
            ) : (
              <span className="vl-num is-empty">—</span>
            )}
          </span>
          <span className="vl-promise-part">
            <a className="vl-quiet-link" href="#/about">{t('promiseCounts')}<span aria-hidden="true"> →</span></a>
          </span>
        </p>
      </section>

      {state.status === 'error' ? (
        <p className="vl-alert" role="alert">
          {t('loadFail')}
          <button type="button" onClick={() => window.location.reload()}>{t('retry')}</button>
        </p>
      ) : null}

      {state.status === 'loading' ? <GroupSkeleton /> : null}

      {state.status === 'ready' ? <section className="vl-discovery-rows" aria-label={locale === 'en' ? 'Recently verified and curator picks' : '最近核验与站长推荐'}>
        {discoveryRows.map((row) => row.items.length ? <div className="vl-discovery-row" key={row.key}><header><h2 title={row.note ?? undefined}>{row.title}</h2><a href="#/sites">{locale === 'en' ? 'View all →' : '查看全部 →'}</a></header><div>{row.items.map((item, index) => <a className="vl-discovery-item" href={`#/site/${item.entryId}`} key={item.entryId} title={(locale === 'en' ? englishText(item.recommendation?.reasonEn) : recommendationReasonOf(item)) || undefined}><b>{String(index + 1).padStart(2, '0')}</b><span>{displayName(item, locale)}</span></a>)}</div></div> : null)}
      </section> : null}

      {state.status === 'ready'
        ? COLLECTIONS.slice(0, groupLimit).map((group, index) => (
            <CollectionGroup
              key={group.id}
              group={group}
              itemsById={itemsById}
              priority={index === 0}
              locale={locale}
            />
          ))
        : null}
      {state.status === 'ready' && groupLimit < COLLECTIONS.length && <div ref={nextGroup} aria-hidden="true" style={{ height: 1 }} />}

      <section className="vl-allsites-entry">
        <a className="vl-allsites-link" href="#/sites">
          {t('allSites')} <Num value={counts.approvedEntries} /><span aria-hidden="true"> →</span>
        </a>
        <p className="vl-allsites-note">
          {t('allSitesSort')}
        </p>
      </section>
    </div>
  )
}

/* 一组 = 标题 + 一句说明 + 一排卡片。成员在语料里缺席就直接不渲染它，
 * 整组一个都没剩下就整组不出现——不留空壳。 */
function CollectionGroup({ group, itemsById, priority = false, locale = 'zh' }) {
  const titleId = useId()
  const members = group.entryIds.map((id) => itemsById.get(id)).filter(Boolean)
  const [visibleCount, setVisibleCount] = useState(6)
  const nextCards = useRef(null)
  useEffect(() => {
    const target = nextCards.current
    if (!target || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setVisibleCount(value => Math.min(members.length, value + 6))
    }, { rootMargin: '300px 0px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [members.length, visibleCount])
  if (!members.length) return null
  const title = locale === 'en' && group.titleEn ? group.titleEn : group.titleZh
  const blurb = locale === 'en' && group.blurbEn ? group.blurbEn : group.blurbZh

  return (
    <section className="vl-group" aria-labelledby={titleId}>
      <header className="vl-group-head">
        <h2 className="vl-group-title" id={titleId}>{title}</h2>
        <p className="vl-group-blurb">{blurb}</p>
      </header>
      <div className="vl-group-grid">
        {members.slice(0, visibleCount).map((item, index) => (
          <SiteCard key={item.entryId} item={item} priority={priority && index < 3} />
        ))}
      </div>
      {visibleCount < members.length && <div ref={nextCards} aria-hidden="true" style={{ height: 1 }} />}
    </section>
  )
}

/* 骨架：灰块，无流光。先占住一组的形状，免得数据到位时整页跳一下。 */
function GroupSkeleton() {
  return (
    <section className="vl-group vl-group--skeleton" aria-hidden="true">
      <header className="vl-group-head">
        <p className="vl-skel vl-skel-title" />
        <p className="vl-skel vl-skel-line is-short" />
      </header>
      <div className="vl-group-grid">
        {[0, 1, 2].map((cell) => (
          <div className="vl-card vl-card--skeleton" key={cell}>
            <span className="vl-skel vl-skel-shot" />
            <span className="vl-skel vl-skel-line" />
            <span className="vl-skel vl-skel-line is-short" />
          </div>
        ))}
      </div>
    </section>
  )
}
