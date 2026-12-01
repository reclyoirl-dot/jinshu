import { isolateHistory } from '@codemirror/commands'
import { type EditorState, type Text } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { CLOSE_RE } from './core/blockSyntax'
import { md, stripFrontmatter } from './core/render'
import type { RenderEnv } from './core/render/markdown'

const titles = ['title-leftbar', 'title-pill', 'title-highlight'] as const
const bodyStyles = ['quote-big', 'card-border', 'card-dashed'] as const
const allStyles = [...titles, ...bodyStyles] as const
export type ParagraphStyle = (typeof allStyles)[number]

export interface ParagraphSelection {
  doc: Text
  from: number
  to: number
  head: number
  text: string
  count: number
  styles: readonly ParagraphStyle[]
  references?: RenderEnv['references']
}

/** 用渲染器的顶层段落行号扩展选区，跳过两端空行，保留段落间的全部空行。 */
export function selectedParagraphs({ doc, selection }: EditorState): ParagraphSelection | null {
  const { from, to, head } = selection.main
  if (from === to || selection.ranges.length !== 1 || !doc.sliceString(from, to).trim()) return null
  const source = doc.toString()
  const body = stripFrontmatter(source)
  const bodyStart = source.length - body.length
  if (from < bodyStart) return null
  const firstBodyLine = doc.lineAt(bodyStart).number
  const start = doc.lineAt(from).number
  const end = doc.lineAt(to - 1).number
  const env: Pick<RenderEnv, 'references'> = {}
  const tokens = md.parse(body, env)
  const paragraphs = []
  let nextLine = start
  for (const token of tokens) {
    if (token.level !== 0 || !token.map) continue
    const first = firstBodyLine + token.map[0]
    const last = firstBodyLine + token.map[1] - 1
    if (first > end) break
    if (last < start) continue
    if (token.type !== 'paragraph_open') return null
    // 链接定义等源文本没有对应的渲染 token，也不能包进素材。
    for (; nextLine < first; nextLine++) {
      if (doc.line(nextLine).text.trim()) return null
    }
    paragraphs.push({ first, last })
    nextLine = last + 1
  }
  for (; nextLine <= end; nextLine++) {
    if (doc.line(nextLine).text.trim()) return null
  }
  if (!paragraphs.length) return null
  const first = doc.line(paragraphs[0].first)
  const last = doc.line(paragraphs[paragraphs.length - 1].last)
  const text = doc.sliceString(first.from, last.to)
  if (text.split('\n').some((line) => CLOSE_RE.test(line.trim()))) return null
  return {
    doc,
    from: first.from,
    to: last.to,
    head,
    text,
    count: paragraphs.length,
    styles: first.number === last.number ? allStyles : bodyStyles,
    references: env.references,
  }
}

export function styledMarkdown(style: ParagraphStyle, text: string) {
  return `:::${style}\n${text}\n:::`
}

export function applyParagraphStyle(view: EditorView, target: ParagraphSelection, style: ParagraphStyle) {
  if (view.state.doc !== target.doc || !target.styles.includes(style)) return false
  const { from, to, head } = target
  const opening = `:::${style}\n`
  const cursor = Math.min(Math.max(head, from), to) + opening.length
  view.dispatch({
    changes: [{ from, insert: opening }, { from: to, insert: '\n:::' }],
    selection: { anchor: cursor },
    annotations: isolateHistory.of('full'),
    scrollIntoView: true,
  })
  view.focus()
  return true
}
