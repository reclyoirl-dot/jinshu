import { Paintbrush, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getBlock } from '../blocks'
import { renderArticle } from '../core/render'
import { getEditorView } from '../editorBridge'
import { applyParagraphStyle, selectedParagraphs, styledMarkdown, type ParagraphSelection } from '../paragraphStyles'
import { toast } from '../toast'
import { useResolvedStyle } from '../useRendered'
import { cx, iconBtn } from './ui'

export default function ParagraphStylePicker() {
  const [target, setTarget] = useState<ParagraphSelection | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const style = useResolvedStyle()
  const choices = useMemo(() => target?.styles.map((id) => ({
    id,
    name: getBlock(id)!.name,
    html: renderArticle(styledMarkdown(id, target.text), style, target.references).html,
  })) ?? [], [target, style])

  useEffect(() => {
    if (!target) return
    closeButton.current?.focus({ preventScroll: true })
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setTarget(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTarget(null)
        getEditorView()?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [target])

  function close() {
    setTarget(null)
    getEditorView()?.focus()
  }

  function open() {
    if (target) return close()
    const view = getEditorView()
    if (!view) return
    const range = selectedParagraphs(view.state)
    if (range) setTarget(range)
    else toast('请选择普通正文段落后再套用样式', 'warning')
  }

  return (
    <div className="relative flex shrink-0 items-center pl-2" ref={root}>
      <button
        type="button" aria-haspopup="dialog" aria-expanded={!!target} onClick={open}
        onMouseDown={(e) => e.preventDefault()}
        className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border-0 bg-brand/10 px-2 text-brand hover:bg-brand/20"
      >
        <Paintbrush size={15} /><span className="text-xs font-semibold">套用样式</span>
      </button>
      {target && (
        <>
          <div className="fixed inset-0 z-40 bg-slate-950/30 sm:hidden" aria-hidden="true" onClick={close} />
          <section
            role="dialog" aria-label="套用段落样式"
            className="fixed inset-x-0 bottom-0 z-40 flex max-h-[72dvh] flex-col overflow-hidden rounded-t-2xl border border-solid border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:absolute sm:bottom-auto sm:left-2 sm:right-auto sm:top-full sm:mt-1 sm:w-[22rem] sm:rounded-xl sm:pb-0"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-white/10">
              <span className="text-sm font-semibold">套用到所选的 {target.count} 段正文</span>
              <button ref={closeButton} className={cx(iconBtn, 'h-8 w-8')} aria-label="关闭样式面板" onClick={close}><X size={16} /></button>
            </div>
            <div className="thin-scroll min-h-0 space-y-2 overflow-y-auto overscroll-contain p-2">
              {choices.map(({ id, name, html }) => (
                <div key={id} className="relative overflow-hidden rounded-lg border border-solid border-slate-200 bg-white dark:border-slate-600">
                  <div className="px-3 pt-2 text-xs font-medium text-slate-600">{name}</div>
                  <div ref={(el) => { if (el) el.inert = true }} aria-hidden="true"
                    className="wx-preview pointer-events-none px-2" dangerouslySetInnerHTML={{ __html: html }} />
                  <button type="button" aria-label={`套用${name}`}
                    className="absolute inset-0 rounded-lg border-0 bg-transparent hover:ring-2 hover:ring-inset hover:ring-brand/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                    onClick={() => {
                      const view = getEditorView()
                      if (!view || !applyParagraphStyle(view, target, id)) toast('正文已更新，请重新选择段落', 'warning')
                      setTarget(null)
                    }} />
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
