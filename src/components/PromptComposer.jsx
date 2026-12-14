/*!
MIT License

Copyright (c) 2023 Jordan-Gilliam

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/
import { iconPaths } from '../lib/film-icons.js'
import { useLayoutEffect, useRef } from 'react'
import '../styles/prompt-composer.css'

export default function PromptComposer({
  value = '',
  onChange,
  onSend,
  onAttach,
  onMention,
  sendSize=40, sendIconSize=24, sendRadius=20, surfaceRadius=28, chipRadius=14,
  attachIconSize=23, promptSize=19,
  sendLabel = 'Send message',
  attachLabel = 'Attach file',
  isLoading = false,
  showAttach = true,
  autoGrow = true,
  maxAutoGrowPx = 280,
  loadingText = 'Sending…',
  placeholder = 'Ask anything',
  disabled = false,
  readOnly = false,
  children,
}) {
  const input = useRef(null)
  const locked = disabled || isLoading || readOnly
  const canSend = !locked && Boolean(onSend && value.trim())

  useLayoutEffect(() => {
    const field = input.current
    if (!autoGrow) {
      field.style.removeProperty('height')
      return
    }

    // A narrower column can wrap the same value onto additional lines.
    function fit() {
      field.style.height = 'auto'
      field.style.height = Math.min(field.scrollHeight, maxAutoGrowPx) + 'px'
    }
    fit()
    let width = field.clientWidth
    const observer = new ResizeObserver(() => {
      if (field.clientWidth !== width) {
        width = field.clientWidth
        fit()
      }
    })
    observer.observe(field)
    return () => observer.disconnect()
  }, [autoGrow, maxAutoGrowPx, value, placeholder])

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing || event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
    event.preventDefault()
    if (canSend && !event.repeat) onSend()
  }

  return (
    <div className="prompt-composer" style={{borderRadius:surfaceRadius, "--chip-radius":chipRadius+"px"}} aria-busy={isLoading}>
      {children && <div className="prompt-composer__tags">{children}</div>}
      <div className="prompt-composer__field">
        <textarea
          ref={input}
          className="prompt-composer__input" style={{fontSize:promptSize}}
          aria-label="Prompt"
          aria-keyshortcuts="Control+Enter Meta+Enter"
          rows={2}
          value={value}
          onChange={onChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          readOnly={readOnly || isLoading}
          placeholder={placeholder}
        />
        {isLoading && <span className="prompt-composer__status" role="status">{loadingText}</span>}
      </div>
      <div className="prompt-composer__actions" style={{height:40,position:"relative"}}>
        {showAttach && onAttach && (
          <button
            type="button"
            className="prompt-composer__attach"
            aria-label={attachLabel}
            onClick={() => onAttach()}
            disabled={locked}
          >
            <svg style={{width:attachIconSize,height:attachIconSize}} viewBox="0 0 24 24" aria-hidden="true">
              <path d={iconPaths.paperclip}/>
            </svg>
          </button>
        )}
        {onMention&&<button type="button" className="prompt-composer__mention" aria-label="Choose command" onClick={onMention} disabled={locked}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths.at}/></svg>
        </button>}
        <button
          type="button"
          className="prompt-composer__send" style={{width:sendSize,height:sendSize,borderRadius:sendRadius,position:"absolute",right:20-sendSize/2,top:20-sendSize/2}}
          aria-label={sendLabel}
          onClick={() => onSend()}
          disabled={!canSend}
        >
          <svg style={{width:sendIconSize,height:sendIconSize}} viewBox="0 0 24 24" aria-hidden="true">
            {isLoading
              ? <circle cx="12" cy="12" r="9" strokeDasharray="36 21" />
              : <path d={iconPaths['arrow-up']}/>}
          </svg>
        </button>
      </div>
    </div>
  )
}
