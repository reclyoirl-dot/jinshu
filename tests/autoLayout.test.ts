import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { history, isolateHistory, redo, undo } from '@codemirror/commands'
import { autoLayout, type SceneChoice } from '../src/core/autoLayout'
import { renderArticle } from '../src/core/render'
import { getTheme } from '../src/themes'

const green = '#18634d'
const options = { theme: getTheme('simple'), primary: green, fontSize: 16, footnoteLinks: false }
const layout = (source: string, scene: SceneChoice = 'auto') => autoLayout(source, green, scene)
const intro = '我们周六相约河边的小书店，聊一聊大家这一个月的阅读体验。'.repeat(5)
const event = '# 读者见面会通知\n\n' + intro + '\n\n**活动时间：** 周六下午\n地点：海棠书店\n报名：[报名表][form]\n\n活动倒计时三天。\n\n[form]: https://example.org/form'
const tutorial = '# 写作教程\n\n## 第一步：整理素材\n\n注意：先备份。\n\n1. 打开文件\n2. 选择图片\n\n~~~md\n## 保留源码\n~~~\n\n## 第二步：导出\n\n到这里就完成了。'
const essay = Array.from({ length: 6 }, (_, n) => '在书店的第' + (n + 1) + '天。' + '窗外的风吹动了书页，我停下来读了一行。'.repeat(5)).join('\n')

describe('整篇自动排版', () => {
  it.each([[essay, 'personal'], [tutorial, 'tutorial'], [event, 'event']] as const)('推荐场景并可重复套用 %#', (source, scene) => {
    const result = layout(source)
    expect(result.scene).toBe(scene)
    expect(result.markdown).not.toBe(source)
    expect(layout(result.markdown).markdown).toBe(result.markdown)
    expect(layout(result.markdown).changes.empty).toBe(true)
    for (const other of ['personal', 'tutorial', 'event'] as const) {
      expect(layout(result.markdown, other).markdown).toBe(layout(source, other).markdown)
    }
  })
  it('相邻的活动字段合成一张卡片，标签与引用式链接在输出里正常显示', () => {
    const result = layout(event)
    expect(result.summary.cards).toBe(1)
    expect(result.summary.gifs).toBe(2)
    const html = renderArticle(result.markdown, options).html
    expect(html).toContain('href="https://example.org/form"')
    expect(html).not.toContain('**')
    expect(html).toContain('notice-speaker-green.gif')
    expect(html).toContain('countdown-three-green.gif')
    expect(html).toContain(green)
    expect(html).not.toContain('未知组件')
  })
  it('保留标题语义、代码、列表、原编号和行内格式', () => {
    const result = layout(tutorial.replace('整理素材', '**整理素材**'))
    const el = document.createElement('div')
    el.innerHTML = renderArticle(result.markdown, options).html
    expect(el.querySelector('h2 strong')?.textContent).toBe('整理素材')
    expect(el.querySelector('pre')?.textContent).toContain('保留源码')
    expect(el.querySelectorAll('li')).toHaveLength(2)
    expect(el.querySelectorAll('h2')).toHaveLength(2)
  })
  it('独立步骤和已有动作列表可推荐教程，单个数字与无关的普通列表维持原义', () => {
    expect(layout('一、准备\n准备一张纸。\n二、记录\n写下日期。').scene).toBe('tutorial')
    expect(layout('1. 打开文件\n2. 选择图片').scene).toBe('tutorial')
    expect(layout('1. 桃子\n2. 苹果').scene).toBe('personal')
    expect(layout('一、个人认为这很重要。').summary.headings).toBe(0)
  })
  it('纯文本中的阿拉伯数字加顿号也能排出步骤，保留作者的原编号', () => {
    const source = '1、准备材料\n先备好纸笔。\n2、记录结果\n写下日期。'
    const result = layout(source)
    expect(result.scene).toBe('tutorial')
    const el = document.createElement('div')
    el.innerHTML = renderArticle(result.markdown, options).html
    expect([...el.querySelectorAll('h2')].map(h => h.textContent?.trim())).toEqual(['1、准备材料', '2、记录结果'])
  })
  it('相邻活动字段优先于教程，分散在不同章节的时间地点沿用教程推荐', () => {
    const source = '# 如何记录一次观察\n\n## 第一步：记录时间\n\n时间：周六\n\n## 第二步：找到角度\n\n地点：花园'
    expect(layout(source).scene).toBe('tutorial')
    expect(layout(source + '\n\n报名方式：在群内登记').scene).toBe('event')
  })
  it('无标记稿的软换行在手机上按段落显示，原句完整', () => {
    const el = document.createElement('div')
    const source = '今天有风。\n后来我们遇见了。\n“下次再见。”'
    el.innerHTML = renderArticle(layout(source).markdown, options).html
    expect([...el.querySelectorAll('p')].map(p => p.textContent)).toEqual(source.split('\n'))
  })
  it('整行加粗的小标题参与排版，正文中的加粗、引用式链接和硬换行完整保留', () => {
    const source = '**写在前面**\n\n这是**重点**。  \n再看[原文][ref]。\n\n**换个角度**\n\n这段也有**重点**。\n\n[ref]: https://example.org'
    const result = layout(source)
    const el = document.createElement('div')
    el.innerHTML = renderArticle(result.markdown, options).html
    expect(result.summary).toMatchObject({ headings: 2, paragraphs: 2 })
    expect([...el.querySelectorAll('h2')].map(h => h.textContent?.trim())).toEqual(['写在前面', '换个角度'])
    expect(el.querySelector('p')?.style.lineHeight).toBe('1.9')
    expect(el.querySelector('p strong')?.textContent).toBe('重点')
    expect(el.querySelector('p a')?.getAttribute('href')).toBe('https://example.org')
    expect(el.querySelectorAll('p br')).toHaveLength(1)
    expect(layout(result.markdown).markdown).toBe(result.markdown)
  })
  it('已有一级标题和纯文本首行标题都能套用品牌色，同时保留一级标题语义', () => {
    for (const preamble of ['# 周末去看海', '周末去看海']) {
      const source = preamble + '\n\n我坐在沙滩上，远远看着渔船回港。'
      for (const scene of ['personal', 'tutorial', 'event'] as const) {
        const el = document.createElement('div')
        el.innerHTML = renderArticle(layout(source, scene).markdown, options).html
        expect(el.querySelector('h1')?.textContent?.trim()).toBe('周末去看海')
        expect(el.innerHTML).toContain(green)
      }
    }
  })
  it('无小标题的长文突出一段开头，保留作者的正文和分隔', () => {
    const source = '# 周末去看海\n\n' + essay + '\n\n---\n\n**最后还是决定回家。**'
    const result = layout(source)
    expect(result.summary.headings).toBe(1)
    expect(result.summary.cards).toBe(1)
    expect(result.markdown).toContain('kind="lead"')
    const el = document.createElement('div')
    el.innerHTML = renderArticle(result.markdown, options).html
    expect(el.querySelector('hr')).not.toBeNull()
    expect(el.textContent).toContain('最后还是决定回家。')
  })
  it('已有动图计入上限，灰色品牌用静态素材，短稿无动图', () => {
    expect(layout(':::card-border\n:::gif-wave\n:::\n:::\n\n' + essay).summary.gifs).toBe(0)
    expect(layout(event + '\n\n![](https://example.org/cat.GIF?v=1)').summary.gifs).toBe(1)
    expect(layout(event + '\n\n<img src="banner.gif">').summary.gifs).toBe(1)
    expect(autoLayout(essay, '#777777').markdown).toContain(':::divider-dots')
    expect(layout('时间：周末\n地点：书店').summary.gifs).toBe(0)
  })
  it('代码围栏中的自动标记、元数据、表格、手动素材和嵌套素材可原样往返', () => {
    const untouched = '---\nname: 教程\n---\n~~~\n:::gif-wave{auto="jinshu-v1"}\n:::\n~~~\n\n:::card-border\n:::title-pill\n一、手写标题\n:::\n:::\n\n| 时间 | 地点 |\n| --- | --- |\n| 早上 | 家里 |'
    const source = untouched + '\n\n' + tutorial
    expect(layout(layout(source).markdown, 'event').markdown).toContain(untouched)
    expect(layout(':::card-border{auto="jinshu-v1"}\n未闭合').markdown).toContain('未闭合')
    const broken = ':::layout-text{auto="jinshu-v1"}\n:::card-border\n作者手选素材\n:::'
    expect(layout(broken).markdown).toBe(broken)
    const crlf = event.replace(/\n/g, '\r\n')
    expect(layout(layout(crlf).markdown).markdown).toBe(layout(crlf).markdown)
  })
  it('在一次编辑事务中应用，撤销与重做都恢复确切的正文，待上传图片位置可映射', () => {
    const placeholder = '![上传中…]()'
    const source = tutorial + '\n\n' + placeholder + '\n\n注意：第二次检查'
    const view = new EditorView({ state: EditorState.create({ doc: source, extensions: [history()] }) })
    try {
      const plan = layout(source)
      const pos = plan.changes.mapPos(source.indexOf(placeholder), 1)
      view.dispatch({ changes: plan.changes, annotations: isolateHistory.of('full') })
      expect(view.state.sliceDoc(pos, pos + placeholder.length)).toBe(placeholder)
      expect(view.state.doc.toString()).toBe(plan.markdown)
      expect(undo(view)).toBe(true)
      expect(view.state.doc.toString()).toBe(source)
      expect(redo(view)).toBe(true)
      expect(view.state.doc.toString()).toBe(plan.markdown)
    } finally {
      view.destroy()
    }
  })
})
