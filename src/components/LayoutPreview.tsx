import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { isolateHistory } from '@codemirror/commands'
import { autoLayout, scenes, type SceneChoice } from '../core/autoLayout'
import { lintHtml } from '../core/lint'
import { renderArticle } from '../core/render'
import { copyArticle } from '../copyArticle'
import { getEditorView } from '../editorBridge'
import { useCurrentDoc, useStudio } from '../store'
import { useUi } from '../store/ui'
import { toast } from '../toast'
import { useResolvedStyle } from '../useRendered'
import PreviewPane from './PreviewPane'
import { Segmented, iconBtn } from './ui'

const choices = (Object.keys(scenes) as SceneChoice[]).map(value => ({ value, label: scenes[value] }))
const secondary = 'rounded-md border border-slate-200 bg-transparent px-2.5 py-1.5 text-xs dark:border-white/15'

export default function LayoutPreview({ close }: { close: () => void }) {
  const doc = useCurrentDoc()
  const style = useResolvedStyle()
  const [choice, setChoice] = useState<SceneChoice>('auto')
  const [original, setOriginal] = useState(false)
  const [copying, setCopying] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const active = useRef(false)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  const layout = useMemo(() => autoLayout(doc.content, style.primary, choice), [doc.content, style.primary, choice])
  const rendered = useMemo(() => renderArticle(layout.markdown, style), [layout.markdown, style])
  const shown = useMemo(() => original ? renderArticle(doc.content, style) : rendered, [original, doc.content, style, rendered])
  const issues = useMemo(() => lintHtml(shown.html), [shown])
  const { headings, cards, dividers, gifs, paragraphs } = layout.summary
  const counts = [[headings, ' 处标题'], [cards, ' 张卡片'], [gifs, ' 处动图'], [dividers, ' 处分隔'], [paragraphs, ' 段正文']]
  const details = counts.filter(([n]) => n).map(([n, label]) => String(n) + label).join(' · ')
  const unchanged = layout.changes.empty
  const description = details || '未找到可自动排版的标题或正文'
  const retry = failed !== null && failed === layout.markdown.replace(/\r\n/g, '\n')

  function backToEditor() {
    close()
    useUi.getState().setMobileTab('edit')
    requestAnimationFrame(() => getEditorView()?.focus())
  }

  async function apply(copy: boolean) {
    const view = getEditorView()
    if (!view || useStudio.getState().currentId !== doc.id || view.state.doc.toString() !== doc.content.replace(/\r\n/g, '\n')) {
      toast('原稿正在更新，请查看最新预览后应用', 'warning')
      return
    }
    if (!unchanged) view.dispatch({ changes: layout.changes, annotations: isolateHistory.of('full') })
    if (!copy) {
      toast('已应用排版')
      backToEditor()
      return
    }
    setCopying(true)
    try {
      await copyArticle(rendered)
      if (active.current) close()
    } catch {
      if (active.current) {
        setFailed(layout.markdown.replace(/\r\n/g, '\n'))
        toast(unchanged && !retry ? '复制失败。请重试复制。' : '排版已应用，复制失败。请重试复制。', 'warning')
      }
    } finally {
      if (active.current) setCopying(false)
    }
  }

  const controls = <div className="space-y-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-slate-900">
    <div className="flex items-center justify-between gap-1">
      <strong className="text-sm">自动排版</strong>
      <button className={iconBtn} aria-label="关闭自动排版" onClick={backToEditor}><X size={16} /></button>
    </div>
    <Segmented value={choice} options={choices} size="sm" onChange={value => { setChoice(value); setOriginal(false); setFailed(null) }} />
    <p aria-live="polite" className="m-0 text-xs text-slate-500">{scenes[layout.scene]} · {description}</p>
    <div className="flex flex-wrap items-center gap-1.5">
      <button className="rounded-md border-0 bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
        disabled={copying || !doc.content.trim()} onClick={() => apply(true)}>{copying ? '复制中…' : retry ? '重试复制' : unchanged ? '复制正文' : '应用并复制'}</button>
      <button className={secondary + ' disabled:opacity-50'} disabled={copying || unchanged || !doc.content.trim()} onClick={() => apply(false)}>只应用</button>
      <button className={secondary} aria-pressed={original} onClick={() => setOriginal(!original)}>{original ? '查看排版' : '查看原稿'}</button>
    </div>
  </div>
  return <PreviewPane html={shown.html} issues={issues} controls={controls} />
}
