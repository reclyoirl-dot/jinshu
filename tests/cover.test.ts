import { describe, expect, it } from 'vitest'
import { contrast, isValidHex } from '../src/core/color'
import {
  COVER_SIZES,
  balanceLines,
  coverColor,
  coverFileName,
  coverLayouts,
  drawCover,
  fitText,
  getCoverLayout,
  layoutCover,
  leadChar,
  plainText,
  tokenize,
  wrapText,
  type CoverText,
  type Measure,
  type PlacedText,
} from '../src/core/cover'
import type { Rect } from '../src/core/cover/paint'
import { PRESET_COLORS } from '../src/config'
import { themes } from '../src/themes'

/** 假的测量函数：中文和全角标点 1em，空格 0.3em，其它 0.55em */
const em: Measure = (s) =>
  Array.from(s).reduce((n, ch) => n + (/\s/.test(ch) ? 0.3 : /[\u{2E80}-\u{9FFF}\u{FF00}-\u{FFEF}]/u.test(ch) ? 1 : 0.55), 0)

const SAMPLES: CoverText[] = [
  { title: '双十一好物推荐：编辑部真实回购的 12 件好东西', subtitle: '不追爆款，不凑单，只推荐用得上的', badge: '原创' },
  { title: '欢迎使用锦书 JinShu', subtitle: '', badge: '' },
  {
    title: '从零搭建一个支持 SSR 的 React 18 + Vite 5 全栈项目，附完整源码与部署踩坑记录，以及性能优化的十个细节',
    subtitle: '一篇讲透：路由、数据预取、流式渲染与缓存策略，以及上线前的检查清单',
    badge: '年度十佳好书推荐榜单',
  },
  { title: 'Supercalifragilisticexpialidocious_and_more_words', subtitle: 'English only subtitle here', badge: 'NEW' },
]

const within = (inner: Rect, outer: Rect, slack = 0.5) =>
  inner.x >= outer.x - slack &&
  inner.y >= outer.y - slack &&
  inner.x + inner.w <= outer.x + outer.w + slack &&
  inner.y + inner.h <= outer.y + outer.h + slack

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('封面文字：切分与断行', () => {
  it('中文逐字切分，英文单词与数字保持完整', () => {
    const t = tokenize('支持 SSR 的 React 18 和 Node.js 5.0')
    const texts = t.map((x) => x.text)
    expect(texts).toEqual(['支', '持', 'SSR', '的', 'React', '18', '和', 'Node.js', '5.0'])
    // 中英文之间的空格要保留
    expect(t.find((x) => x.text === '的')!.space).toBe(true)
    expect(t.find((x) => x.text === 'SSR')!.space).toBe(true)
  })

  it('标点避头尾：行首标点粘到前一个字，开引号粘到后一个字', () => {
    const texts = tokenize('《三体》读后感：好看！').map((x) => x.text)
    expect(texts).toEqual(['《三', '体》', '读', '后', '感：', '好', '看！'])
    for (const w of [2, 3, 4, 5]) {
      for (const line of wrapText('「你好」，世界。我们（一起）出发吧！', w, em)) {
        expect(line).not.toMatch(/^[，。、；：！？）》」』]/)
        expect(line).not.toMatch(/[（《「『]$/)
      }
    }
  })

  it('贪心断行不超宽，手动换行会保留', () => {
    const lines = wrapText('今天天气很好我们一起去公园散步吧', 5, em)
    expect(lines).toEqual(['今天天气很', '好我们一起', '去公园散步', '吧'])
    expect(wrapText('第一行\n第二行', 10, em)).toEqual(['第一行', '第二行'])
    // 超长英文单词按字符硬拆
    const long = wrapText('Supercalifragilisticexpialidocious', 5, em)
    expect(long.length).toBeGreaterThan(1)
    expect(long.join('')).toBe('Supercalifragilisticexpialidocious')
    for (const l of long) expect(em(l)).toBeLessThanOrEqual(5)
  })

  it('均衡断行：行数不变、不留孤字', () => {
    const text = '今天天气很好我们一起去公园散步吧'
    const greedy = wrapText(text, 15, em)
    expect(greedy.map((l) => Array.from(l).length)).toEqual([15, 1])
    const balanced = balanceLines(text, 15, em)
    expect(balanced).toHaveLength(2)
    expect(balanced.join('')).toBe(text)
    expect(Math.min(...balanced.map((l) => Array.from(l).length))).toBeGreaterThanOrEqual(6)
  })

  it('均衡断行：优先断在标点之后、中英文交界处', () => {
    expect(balanceLines('双十一好物推荐：编辑部真实回购的好东西', 12, em)).toEqual(['双十一好物推荐：', '编辑部真实回购的好东西'])
    expect(balanceLines('欢迎使用锦书 JinShu', 6, em)).toEqual(['欢迎使用锦书', 'JinShu'])
  })

  it('去掉 Markdown 标记、合并空白', () => {
    expect(plainText('**锦书**  的 `封面` [生成器](https://x.y)')).toBe('锦书 的 封面 生成器')
    expect(plainText('  第一行 \n\n 第二行  ')).toBe('第一行\n第二行')
  })
})

describe('封面文字：自动缩字号', () => {
  const opts = { maxWidth: 560, maxHeight: 200, maxLines: 3, maxSize: 64, minSize: 34, lineHeight: 1.28 }

  it('短标题用最大字号', () => {
    const r = fitText('今天聊聊排版', em, opts)
    expect(r.size).toBe(64)
    expect(r.lines).toEqual(['今天聊聊排版'])
    expect(r.truncated).toBe(false)
  })

  it('字越多行数越多、同样行数时字号越小，且始终放得下', () => {
    let last = { lines: 0, size: Infinity }
    for (let n = 4; n <= 40; n += 3) {
      const r = fitText('字'.repeat(n), em, opts)
      expect(r.lines.length).toBeGreaterThanOrEqual(last.lines)
      if (r.lines.length === last.lines) expect(r.size).toBeLessThanOrEqual(last.size)
      expect(r.lines.length).toBeLessThanOrEqual(opts.maxLines)
      expect(r.height).toBeLessThanOrEqual(opts.maxHeight + 0.01)
      expect(r.width).toBeLessThanOrEqual(opts.maxWidth + 0.5)
      expect(r.lines.join('')).toBe('字'.repeat(n))
      last = { lines: r.lines.length, size: r.size }
    }
    expect(last.size).toBeLessThan(64)
  })

  it('再缩小一点就能少一行时，取少一行的方案', () => {
    // 22 个字：26px 要两行，25px 正好一行
    const r = fitText('一篇讲透路由数据预取流式渲染与缓存策略好的呀', em, { maxWidth: 560, maxHeight: 90, maxLines: 2, maxSize: 26, minSize: 20, lineHeight: 1.45 })
    expect(r.lines).toHaveLength(1)
    expect(r.size).toBe(25)
  })

  it('最小字号也放不下时截断并加省略号', () => {
    const r = fitText('很长的标题'.repeat(30), em, opts)
    expect(r.truncated).toBe(true)
    expect(r.size).toBe(opts.minSize)
    expect(r.lines).toHaveLength(3)
    expect(r.lines[2].endsWith('…')).toBe(true)
    expect(r.width).toBeLessThanOrEqual(opts.maxWidth + 0.5)
  })

  it('高度不够时减少行数', () => {
    const r = fitText('字'.repeat(30), em, { ...opts, maxHeight: 100 })
    expect(r.height).toBeLessThanOrEqual(100)
  })

  it('空文字不占位置', () => {
    const r = fitText('   ', em, opts)
    expect(r.lines).toEqual([])
    expect(r.height).toBe(0)
  })
})

describe('封面版式数据', () => {
  it('4–6 套版式，id 唯一，覆盖通用 / 科技 / 文艺 / 双十一', () => {
    expect(coverLayouts.length).toBeGreaterThanOrEqual(4)
    expect(coverLayouts.length).toBeLessThanOrEqual(6)
    expect(new Set(coverLayouts.map((l) => l.id)).size).toBe(coverLayouts.length)
    const tags = new Set(coverLayouts.map((l) => l.tag))
    for (const tag of ['通用', '科技', '文艺', '双十一'] as const) expect(tags.has(tag)).toBe(true)
    for (const l of coverLayouts) {
      expect(l.name).toBeTruthy()
      expect(l.description).toBeTruthy()
    }
  })

  it('两种输出尺寸：2.35:1 与 1:1', () => {
    expect(COVER_SIZES.cover).toMatchObject({ w: 900, h: 383 })
    expect(Math.abs(COVER_SIZES.cover.w / COVER_SIZES.cover.h - 2.35)).toBeLessThan(0.01)
    expect(COVER_SIZES.square.w).toBe(COVER_SIZES.square.h)
  })

  it('每个尺寸的文字区域、角标都在画布内，字号范围合理', () => {
    for (const l of coverLayouts) {
      for (const size of ['cover', 'square'] as const) {
        const { w, h } = COVER_SIZES[size]
        const f = l.frames[size]
        expect(within(f.box, { x: 0, y: 0, w, h }), `${l.id}/${size} box`).toBe(true)
        for (const s of [f.title, f.subtitle, f.badge]) {
          if (!s) continue
          expect(s.minSize).toBeGreaterThan(0)
          expect(s.minSize).toBeLessThanOrEqual(s.maxSize)
          expect(s.maxLines).toBeGreaterThanOrEqual(1)
          expect(s.lineHeight).toBeGreaterThanOrEqual(1)
        }
        // 标题最小字号下至少放得下一行
        expect(f.title.minSize * f.title.lineHeight).toBeLessThanOrEqual(f.box.h)
        if (f.badge) {
          expect(f.badge.x).toBeGreaterThanOrEqual(0)
          expect(f.badge.x).toBeLessThanOrEqual(w)
          expect(f.badge.y).toBeGreaterThanOrEqual(0)
          expect(f.badge.y).toBeLessThanOrEqual(h)
        }
      }
    }
  })

  it('双十一版式默认使用电商素材包的红 / 橙 / 金', () => {
    const l = getCoverLayout('double-eleven')
    expect(l.tag).toBe('双十一')
    expect(l.defaultColor).toBe('#e8402f')
    const pal = l.palette(l.defaultColor!)
    expect(pal.bg).toBe('#e8402f')
    expect(pal.accent).toBe('#ff8a1f')
    expect(pal.badgeBg).toBe('#ffd36a')
  })

  it('封面主色：自选 > 版式自带 > 文章主色', () => {
    const minimal = getCoverLayout('minimal')
    const eleven = getCoverLayout('double-eleven')
    expect(coverColor(minimal, null, '#07c160')).toBe('#07c160')
    expect(coverColor(eleven, null, '#07c160')).toBe('#e8402f')
    expect(coverColor(eleven, '#1e80ff', '#07c160')).toBe('#1e80ff')
    expect(getCoverLayout('不存在')).toBe(coverLayouts[0])
  })

  it('任意主色下文字都看得清（对比度 ≥ 3:1，大字号标准）', () => {
    const primaries = [
      ...new Set([...themes.map((t) => t.defaults.primary), ...PRESET_COLORS, '#ffffff', '#000000', '#ffd36a', '#ff8a1f', '#e8402f', '#7f7f7f', '#00ffff', '#ffff00']),
    ]
    for (const l of coverLayouts) {
      for (const p of primaries) {
        const pal = l.palette(p)
        for (const c of Object.values(pal).flat()) expect(isValidHex(c), `${l.id} ${p} ${c}`).toBe(true)
        for (const under of [pal.bg, ...(pal.behind ?? [])]) {
          expect(contrast(pal.title, under), `${l.id} ${p} 标题`).toBeGreaterThanOrEqual(3)
          expect(contrast(pal.subtitle, under), `${l.id} ${p} 副标题`).toBeGreaterThanOrEqual(3)
        }
        expect(contrast(pal.badgeText, pal.badgeBg), `${l.id} ${p} 角标`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('题字版式取标题第一个有分量的字', () => {
    expect(leadChar('《三体》读后感')).toBe('三')
    expect(leadChar('  “AI” 来了')).toBe('A')
    expect(leadChar('……')).toBe('')
  })
})

describe('封面排版与绘制', () => {
  const measureFor = () => em

  it('主副标题在文字区域内、上下不重叠，角标不压住文字', () => {
    for (const l of coverLayouts) {
      for (const size of ['cover', 'square'] as const) {
        const frame = l.frames[size]
        const { w, h } = COVER_SIZES[size]
        for (const text of SAMPLES) {
          const p = layoutCover(frame, text, measureFor)
          const tag = `${l.id}/${size}/${text.title.slice(0, 6)}`
          expect(p.title, tag).not.toBeNull()
          const blocks = [p.title, p.subtitle].filter((x): x is PlacedText => !!x)
          for (const b of blocks) {
            expect(within(b.rect, frame.box), `${tag} 超出文字区域`).toBe(true)
            expect(b.lines.length).toBeLessThanOrEqual(b.style.maxLines)
          }
          if (p.subtitle) expect(p.subtitle.rect.y, tag).toBeGreaterThanOrEqual(p.title!.rect.y + p.title!.rect.h)
          if (p.badge) {
            expect(within(p.badge.box, { x: 0, y: 0, w, h }), `${tag} 角标出界`).toBe(true)
            for (const b of blocks) expect(overlaps(p.badge.box, b.rect), `${tag} 角标压字`).toBe(false)
          } else expect(text.badge === '' || !frame.badge).toBe(true)
        }
      }
    }
  })

  /** 记录绘制调用的假 canvas：测量按 font 里的字号换算 */
  function fakeCanvas() {
    const calls: { text: string; x: number; y: number; size: number; align: string }[] = []
    const state: Record<string | symbol, unknown> = { font: '10px sans-serif', textAlign: 'start' }
    const sizeOf = () => parseFloat(/([\d.]+)px/.exec(String(state.font))![1])
    const ctx = new Proxy(state, {
      get(target, key) {
        if (key === 'measureText') return (s: string) => ({ width: em(s) * sizeOf() })
        if (key === 'fillText' || key === 'strokeText')
          return (text: string, x: number, y: number) => calls.push({ text, x, y, size: sizeOf(), align: String(target.textAlign) })
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} })
        if (key in target) return target[key]
        return () => {}
      },
      set(target, key, value) {
        target[key] = value
        return true
      },
    })
    return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
  }

  it('每套版式两个尺寸都能画完，文字完整且不出画布', () => {
    for (const l of coverLayouts) {
      for (const size of ['cover', 'square'] as const) {
        const { w, h } = COVER_SIZES[size]
        const { ctx, calls } = fakeCanvas()
        const text = { title: '锦书封面生成器', subtitle: '一键导出两种尺寸', badge: '新品' }
        drawCover(ctx, { layout: l, size, text, primary: '#07c160' })
        const drawn = calls.map((c) => c.text).join('')
        for (const s of Object.values(text)) expect(drawn, `${l.id}/${size}`).toContain(s)
        // 文字行都是左对齐逐行绘制的；装饰大字（右对齐）允许出血
        for (const c of calls.filter((c) => c.align === 'left')) {
          expect(c.x).toBeGreaterThanOrEqual(0)
          expect(c.x + em(c.text) * c.size).toBeLessThanOrEqual(w + 0.5)
          expect(c.y).toBeGreaterThan(0)
          expect(c.y).toBeLessThan(h)
        }
      }
    }
  })

  it('2 倍高清只放大画布，排版结果不变', () => {
    const l = getCoverLayout('tech')
    const a = drawCover(fakeCanvas().ctx, { layout: l, size: 'cover', text: SAMPLES[0], primary: '#1e80ff' })
    const b = drawCover(fakeCanvas().ctx, { layout: l, size: 'cover', text: SAMPLES[0], primary: '#1e80ff', scale: 2 })
    expect(b.title).toEqual(a.title)
  })

  it('下载文件名包含标题、尺寸名和像素', () => {
    expect(coverFileName('双十一 / 好物', 'cover')).toBe('双十一 _ 好物-头条封面-900x383.png')
    expect(coverFileName('', 'square', 2)).toBe('封面-分享小图-1000x1000.png')
  })
})
