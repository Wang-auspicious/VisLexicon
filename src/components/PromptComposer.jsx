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
  onVoice, expanded=false,
  sendSize=40, sendIconSize=24, sendRadius=20, surfaceRadius=28,
  attachIconSize=21, micIconSize=20, promptSize=18,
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
  }, [autoGrow, maxAutoGrowPx, value, placeholder, promptSize])

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing || event.key !== 'Enter' || event.shiftKey) return
    event.preventDefault()
    if (canSend && !event.repeat) onSend()
  }
  const send=Boolean(value.trim())||isLoading
  return (
    <div className="prompt-composer" style={{borderRadius:surfaceRadius}} aria-busy={isLoading}>
      {showAttach&&onAttach&&<button type="button" className="prompt-composer__attach" aria-label={attachLabel}
        aria-expanded={expanded} onClick={onAttach} disabled={locked}>
        <svg width={attachIconSize} height={attachIconSize} viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths.plus}/></svg>
      </button>}
      <div className="prompt-composer__field">
        <textarea ref={input} className="prompt-composer__input" style={{fontSize:promptSize}}
          aria-label="Prompt" aria-keyshortcuts="Enter Control+Enter Meta+Enter" rows={1}
          value={value} onChange={onChange} onKeyDown={handleKeyDown} disabled={disabled}
          readOnly={readOnly || isLoading} placeholder={placeholder}/>
        {isLoading&&<span className="prompt-composer__status" role="status">{loadingText}</span>}
      </div>
      <button type="button" className="prompt-composer__mic" aria-label="Try dictation example"
        disabled={locked} onClick={()=>onVoice('dictation')}>
        <svg width={micIconSize} height={micIconSize} viewBox="0 0 24 24" aria-hidden="true"><path d={iconPaths.mic}/></svg>
      </button>
      <button type="button" className="prompt-composer__send"
        style={{width:sendSize,height:sendSize,borderRadius:sendRadius,marginInline:(40-sendSize)/2}}
        aria-label={send?sendLabel:'Try voice example'} onClick={send?onSend:()=>onVoice('voice')}
        disabled={send?!canSend:locked}>
        <svg width={sendIconSize} height={sendIconSize} viewBox="0 0 24 24" aria-hidden="true">
          {isLoading?<circle cx="12" cy="12" r="9" strokeDasharray="36 21"/>:
            <path d={send?iconPaths['arrow-up']:iconPaths.wave}/>}
        </svg>
      </button>
    </div>
  )
}
