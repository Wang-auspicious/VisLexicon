import { useState } from 'react'
import { flushSync } from 'react-dom'
import DomainMark from './DomainMark.jsx'
import { useT, useLocale } from '../i18n.js'
import { englishText } from '../lib/localized-content.js'

/**
 * 三张页面预览：左侧主图 + 右侧上下两张。
 * 点右侧图时，该图与主图互换位置（View Transition / 即时切换）。
 * 简介只写在主图下方，用页面 title，不用导览句。
 */

function altFor(page, name, fallback, locale) {
  if (locale === 'en') return englishText(page?.shot?.altEn, `${name} — ${englishText(page?.role, 'website')} preview`)
  if (page?.shot?.alt) return page.shot.alt
  return fallback || name
}

function captionFor(page, locale) {
  if (locale === 'en') return englishText(page?.titleEn, englishText(page?.title, ({identity:'Homepage',breadth:'Collection overview',proof:'Source example'})[page?.role] || 'Website preview'))
  const title = typeof page?.title === 'string' ? page.title.trim() : ''
  return title || null
}

function ShotFrame({ page, name, homepage, featured, emptyLabel }) {
  const locale = useLocale()
  const shot = page?.shot
  const transitionName = page?.role ? `vl-shot-${page.role}` : undefined
  return (
    <div className={featured ? 'sd-ev-frame sd-ev-frame-hero' : 'sd-ev-frame'}>
      {shot?.src ? (
        <img
          src={shot.src}
          alt={altFor(page, name, emptyLabel, locale)}
          width={shot.width || undefined}
          height={shot.height || undefined}
          /* 三张图都在按需打开的浮窗里、都在首屏，lazy 的交叉观察在浮窗刚挂载时
             判定不出可见，两张缩略图会一直不发请求——所以一律 eager。 */
          loading="eager"
          fetchPriority={featured ? 'high' : 'low'}
          decoding="async"
          style={transitionName ? { viewTransitionName: transitionName } : undefined}
        />
      ) : (
        <div className="sd-ev-empty">
          <DomainMark url={page?.sourceUrl || homepage} name={name} />
          <span>{emptyLabel}</span>
        </div>
      )}
    </div>
  )
}

export default function EvidenceTrio({ pages, name, homepage }) {
  const t = useT()
  const locale = useLocale()
  const list = (pages ?? []).filter(Boolean)
  const [heroIndex, setHeroIndex] = useState(0)

  if (list.length === 0) {
    return <p className="sd-empty-note">{t('noPreview')}</p>
  }

  const safeHero = Math.min(heroIndex, list.length - 1)
  const hero = list[safeHero]
  const rest = list.filter((_, index) => index !== safeHero)
  const caption = captionFor(hero, locale)

  const promote = (absoluteIndex) => {
    if (absoluteIndex === safeHero) return
    const reduce = typeof window !== 'undefined'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = typeof document !== 'undefined' ? document.startViewTransition : null
    if (reduce || typeof start !== 'function') {
      setHeroIndex(absoluteIndex)
      return
    }
    const transition = start.call(document, () => {
      flushSync(() => setHeroIndex(absoluteIndex))
    })
    // 快速连点会取消前一个截图动画，主图状态仍由更新回调提交。
    transition.ready.catch(error => {
      if (!['AbortError', 'InvalidStateError'].includes(error.name)) throw error
    })
  }

  return (
    <div className="sd-ev-block">
      <div className="sd-ev-stage">
        <div className="sd-ev-hero">
          <ShotFrame page={hero} name={name} homepage={homepage} featured emptyLabel={t('noShot')} />
        </div>
        {rest.length > 0 ? (
          <div className="sd-ev-thumbs">
            {rest.map((page) => {
              const absoluteIndex = list.indexOf(page)
              const label = captionFor(page, locale) || altFor(page, name, t('noShot'), locale)
              return (
                <button
                  type="button"
                  className="sd-ev-thumb"
                  key={page.role || absoluteIndex}
                  onClick={() => promote(absoluteIndex)}
                  aria-label={t('promoteShot').replace('{label}', label)}
                >
                  <ShotFrame page={page} name={name} homepage={homepage} featured={false} emptyLabel={t('noShot')} />
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
      {caption ? <p className="sd-ev-cap">{caption}</p> : null}
    </div>
  )
}
