import { useState } from 'react'
import { flushSync } from 'react-dom'

function visiblePages(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, idx) => idx + 1)
  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('ellipsis-left')
  for (let p = start; p <= end; p++) pages.push(p)
  if (end < total - 1) pages.push('ellipsis-right')
  pages.push(total)
  return pages
}

export default function Pagination({ page: safePage, totalPages, en, title = '', busy = false, onNextIntent, onChange: goToPage }) {
  const [expanded, setExpanded] = useState(false)
  const expand = () => {
    if (!expanded) flushSync(() => setExpanded(true))
  }
  if (totalPages <= 1) return null
  const pageButtons = visiblePages(safePage, totalPages)
  const rangeText = `${safePage} / ${totalPages}`
  return (
    <nav
      className="vl-pager"
      aria-label={en ? `${title} pagination` : `${title} 分页`}
    >
      <span className="vl-pager-range">{rangeText}</span>
      <div className="vl-pager-controls">
        <button
          type="button"
          className="vl-pager-btn vl-pager-icon-btn"
          disabled={busy || safePage <= 1}
          aria-label={en ? 'Previous page' : '上一页'}
          title={en ? 'Previous page' : '上一页'}
          onClick={() => goToPage(safePage - 1)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <div className="vl-pager-pages">
          {pageButtons.map((entry) => (
            typeof entry === 'number' ? (
              <button
                key={entry}
                disabled={busy}
                type="button"
                className={`vl-pager-num${entry === safePage ? ' is-active' : ''}`}
                aria-current={entry === safePage ? 'page' : undefined}
                onClick={() => goToPage(entry)}
              >
                {entry}
              </button>
            ) : (
              <span key={entry} className="vl-pager-ellipsis" aria-hidden="true">…</span>
            )
          ))}
        </div>

        {totalPages > 5 ? (
          <select
            className="vl-pager-select"
            value={safePage}
            onPointerDownCapture={expand}
            onFocus={expand}
            disabled={busy}
            aria-label={en ? 'Jump to page' : '跳转到页码'}
            onChange={(event) => goToPage(Number(event.target.value))}
          >
            {(expanded ? Array.from({ length: totalPages }, (_, idx) => idx + 1) : [safePage]).map((num) => (
              <option key={num} value={num}>
                {en ? `P${num}` : `${num} 页`}
              </option>
            ))}
          </select>
        ) : null}

        <button
          type="button"
          className="vl-pager-btn vl-pager-icon-btn"
          onPointerEnter={onNextIntent}
          onFocus={onNextIntent}
          disabled={busy || safePage >= totalPages}
          aria-label={en ? 'Next page' : '下一页'}
          title={en ? 'Next page' : '下一页'}
          onClick={() => goToPage(safePage + 1)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    </nav>
  )
}
