import { history, redo, undo } from '@codemirror/commands'
import { EditorState, Transaction } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { describe, expect, it } from 'vitest'
import { renderArticle } from '../src/core/render'
import { applyParagraphStyle, selectedParagraphs, styledMarkdown } from '../src/paragraphStyles'
import { getTheme } from '../src/themes'

function select(source: string, anchor: number, head: number) {
  return selectedParagraphs(EditorState.create({ doc: source, selection: { anchor, head } }))
}

describe('给正文套样式', () => {
  it('半句、反向选区和选到下一行行首都只包含实际选中的段落', () => {
    const source = '春天到了，**第一枝樱花**开了。\n\n下一段'
    const end = source.indexOf('\n')
    for (const [anchor, head] of [[6, 10], [10, 6], [0, end + 2]]) {
      const range = select(source, anchor, head)!
      expect(range.text).toBe(source.slice(0, end))
      expect(range.count).toBe(1)
      expect(range.styles).toHaveLength(6)
    }
  })

  it('多段与段内软换行只提供正文类样式，完整保留空行', () => {
    for (const gap of ['\n', '\n\n', '\n \n\n']) {
      const source = `第一行${gap}第二行`
      const range = select(source, source.length - 1, 1)!
      expect(range.styles).toEqual(['quote-big', 'card-border', 'card-dashed'])
      expect(range.count).toBe(gap === '\n' ? 1 : 2)
      expect(styledMarkdown('quote-big', range.text)).toBe(`:::quote-big\n${source}\n:::`)
    }
  })

  it.each([
    '~~~js\n正文\n~~~', '    正文', '- 列表\n  正文', '| 表头 |\n| --- |\n| 正文 |',
    '> 正文', '# 正文', ':::card-border\n:::quote-big\n正文\n:::\n:::',
    ':::card-border\n正文', '---\ntitle: 正文\n---\n\n文章',
  ])('拒绝段落以外的结构 %s', (source) => {
    const start = source.indexOf('正文')
    expect(select(source, start, start + 2)).toBeNull()
  })

  it('按整片选区检查，中间有列表、引用定义或会提前闭合素材的行时都不写回', () => {
    for (const middle of ['- 列表', '[id]: https://example.com', ':::']) {
      const source = `段落一\n\n${middle}\n\n段落二`
      expect(select(source, 1, source.length - 1)).toBeNull()
    }
    expect(select('正文', 1, 1)).toBeNull()
    expect(select('第一段\n\n第二段', 3, 5)).toBeNull()
  })

  it('带 frontmatter 时仍指向原文正确位置，六款预览与正文使用相同素材、引用链接和主题色', () => {
    const text = '关于**花期**的[记录][ref]'
    const source = `---\ntheme: simple\n---\n\n${text}\n\n[ref]: https://example.org/spring`
    const start = source.indexOf(text)
    const range = select(source, start, start + 2)!
    expect([range.from, range.to]).toEqual([start, start + text.length])
    const options = { theme: getTheme('simple'), primary: '#ae258b', fontSize: 16, footnoteLinks: false }
    for (const id of range.styles) {
      const block = styledMarkdown(id, range.text)
      const preview = renderArticle(block, options, range.references)
      const final = renderArticle(source.slice(0, range.from) + block + source.slice(range.to), options)
      expect(preview.html).toBe(final.html)
      expect(final.html).toContain('<strong')
      expect(final.html).toContain('href="https://example.org/spring"')
      expect(final.text.trim()).toMatch(/关于花期的记录$/)
    }
  })

  it('在原位置继续输入，套样式可单独撤销并恢复原选区', () => {
    const view = new EditorView({ state: EditorState.create({ doc: '第一段', extensions: [history()] }) })
    try {
      view.dispatch({ changes: { from: 3, insert: '原文' }, selection: { anchor: 5, head: 3 }, annotations: Transaction.userEvent.of('input.type') })
      const range = selectedParagraphs(view.state)!
      expect(applyParagraphStyle(view, range, 'card-border')).toBe(true)
      expect(view.state.doc.toString()).toBe(':::card-border\n第一段原文\n:::')
      view.dispatch(view.state.replaceSelection('新'))
      expect(view.state.doc.toString()).toBe(':::card-border\n第一段新原文\n:::')
      expect(undo(view)).toBe(true)
      expect(view.state.doc.toString()).toBe(':::card-border\n第一段原文\n:::')
      expect(undo(view)).toBe(true)
      expect(view.state.doc.toString()).toBe('第一段原文')
      expect(view.state.selection.main.anchor).toBe(5)
      expect(view.state.selection.main.head).toBe(3)
      expect(redo(view)).toBe(true)
      expect(view.state.doc.toString()).toBe(':::card-border\n第一段原文\n:::')
      expect(applyParagraphStyle(view, range, 'quote-big')).toBe(false)
    } finally {
      view.destroy()
    }
  })
})
