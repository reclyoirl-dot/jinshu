/**
 * 封面文字排版：中文按字断行、英文单词不拆、标点避头尾，各行长度尽量均衡，并在给定区域里自动缩字号。
 * 这里只做纯计算，文字宽度由调用方传入的 measure 提供（浏览器里用 canvas.measureText），方便单元测试。
 */

/** 返回文字在 1px 字号下的宽度（即以 em 为单位） */
export type Measure = (text: string) => number

/** 不能出现在行首的标点（会粘到前一个字上） */
const NO_START = new Set(Array.from('，。、；：！？）》」』】〕〉”’…—～·%‰,.;:!?)]}'))
/** 不能出现在行尾的标点（会粘到后一个字上） */
const NO_END = new Set(Array.from('（《「『【〔〈“‘([{'))
/** 在这些标点之后断行最自然 */
const SOFT_END = /[，。、；：！？）》」』】…—,.;:!?)\]]$/u

/** 中日韩文字、全角符号和 emoji：每个字之后都可以断行 */
const WIDE = /[\u{2E80}-\u{9FFF}\u{AC00}-\u{D7AF}\u{F900}-\u{FAFF}\u{FE30}-\u{FE4F}\u{FF00}-\u{FFEF}\u{1F000}-\u{1FAFF}\u{20000}-\u{3FFFF}]/u

export interface Token {
  text: string
  /** 与前一个 token 之间有空格 */
  space: boolean
  /** 在原文中的起始下标（UTF-16） */
  start: number
}

/** 把一段文字（不含换行）切成不可再分的 token */
export function tokenize(text: string): Token[] {
  const raw: Token[] = []
  let word = ''
  let wordStart = 0
  let space = false
  let pos = 0
  const flush = () => {
    if (!word) return
    raw.push({ text: word, space, start: wordStart })
    word = ''
    space = false
  }
  for (const ch of Array.from(text)) {
    if (/\s/u.test(ch)) {
      flush()
      space = raw.length > 0
    } else if (WIDE.test(ch) || (ch > '\u{ff}' && (NO_START.has(ch) || NO_END.has(ch)))) {
      // 中文和全角标点单独成 token；半角标点留在英文单词里，避免 5.0、Node.js 被拆开
      flush()
      raw.push({ text: ch, space, start: pos })
      space = false
    } else {
      if (!word) wordStart = pos
      word += ch
    }
    pos += ch.length
  }
  flush()

  // 标点避头尾：行首禁用的并到前一个 token，行尾禁用的并到后一个 token
  const out: Token[] = []
  let carry = null as Token | null
  for (const t of raw) {
    const first = Array.from(t.text)[0]
    if (!carry && out.length && !t.space && NO_START.has(first)) {
      out[out.length - 1].text += t.text
      continue
    }
    if (t.text.length === 1 && NO_END.has(t.text)) {
      carry = carry ? { ...carry, text: carry.text + t.text } : { ...t }
      continue
    }
    out.push(carry ? { text: carry.text + t.text, space: carry.space, start: carry.start } : t)
    carry = null
  }
  if (carry) out.push(carry)
  return out
}

/** 去掉标题里常见的 Markdown 行内标记，合并多余空白（保留手动换行） */
export function plainText(src: string): string {
  return src
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1$2')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((l) => l.replace(/[ \t\u{3000}]+/gu, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

const joinTokens = (tokens: Token[]) => tokens.map((t, i) => (i && t.space ? ' ' : '') + t.text).join('')

/** 按宽度断行（贪心）。text 里的 \n 视为强制换行；width 为单行宽度上限 */
export function wrapText(text: string, maxWidth: number, width: (s: string) => number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const token of tokenize(para)) {
      const next = line ? line + (token.space ? ' ' : '') + token.text : token.text
      if (!line || width(next) <= maxWidth) line = next
      else {
        lines.push(line)
        line = token.text
      }
      // 单个英文 token 就超宽（超长单词、网址）：按字符硬拆。中文字连同粘着的标点不拆，交给缩字号处理
      while (width(line) > maxWidth && Array.from(line).length > 1 && !WIDE.test(line)) {
        const chars = Array.from(line)
        let cut = 1
        while (cut < chars.length - 1 && width(chars.slice(0, cut + 1).join('')) <= maxWidth) cut++
        lines.push(chars.slice(0, cut).join(''))
        line = chars.slice(cut).join('')
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

/* ---------- 均衡断行 ---------- */

interface WordSegmenter {
  segment: (s: string) => Iterable<{ index: number }>
}
let segmenter: WordSegmenter | null | undefined

/** 用浏览器自带的分词（Intl.Segmenter）找出词的起点；不支持时返回 null，退化为按字断行 */
function wordStarts(text: string): Set<number> | null {
  if (segmenter === undefined) {
    const Ctor = (Intl as unknown as { Segmenter?: new (locale: string, o: { granularity: 'word' }) => WordSegmenter }).Segmenter
    segmenter = Ctor ? new Ctor('zh-CN', { granularity: 'word' }) : null
  }
  return segmenter ? new Set(Array.from(segmenter.segment(text), (s) => s.index)) : null
}

/** 在 next 之前断行的代价：空格、标点后最好，中英文交界次之，把一个词拆开最差 */
function breakCost(prev: Token, next: Token, starts: Set<number> | null): number {
  if (next.space || SOFT_END.test(prev.text)) return 0
  const a = Array.from(prev.text).pop()!
  const b = Array.from(next.text)[0]
  if (WIDE.test(a) !== WIDE.test(b)) return 0
  if (starts && !starts.has(next.start)) return 0.15
  return 0.06
}

/** 最后一行只剩一两个字（孤字）的代价 */
function widowCost(last: Token[]): number {
  const chars = Array.from(joinTokens(last)).length
  return last.length === 1 && chars <= 2 ? 0.3 : 0
}

/**
 * 均衡断行：行数与贪心断行相同，但让各行长度接近，并优先断在标点、空格和词与词之间，
 * 避免「最后一行只剩一个字」或把一个词拆到两行。动态规划，token 数很少，开销可以忽略。
 */
export function balanceLines(text: string, maxWidth: number, width: (s: string) => number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    const greedy = wrapText(para, maxWidth, width)
    const tokens = tokenize(para)
    const n = greedy.length
    // 一行放得下，或有超宽的单个 token（已被硬拆）时保持贪心结果
    if (n < 2 || tokens.some((t) => width(t.text) > maxWidth)) {
      lines.push(...greedy)
      continue
    }
    const m = tokens.length
    const starts = wordStarts(para)
    const target = width(para) / n
    const lineWidth = new Map<number, number>()
    const widthOf = (i: number, j: number) => {
      const key = i * 1000 + j
      let v = lineWidth.get(key)
      if (v === undefined) lineWidth.set(key, (v = width(joinTokens(tokens.slice(i, j)))))
      return v
    }
    // cost[k][j]：前 j 个 token 排成 k 行的最小代价；from 记录上一行的起点
    const cost = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(Infinity))
    const from = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(-1))
    cost[0][0] = 0
    for (let k = 1; k <= n; k++) {
      for (let i = k - 1; i < m; i++) {
        if (cost[k - 1][i] === Infinity) continue
        for (let j = i + 1; j <= m; j++) {
          const w = widthOf(i, j)
          if (w > maxWidth) break
          const c =
            cost[k - 1][i] +
            0.5 * ((w - target) / maxWidth) ** 2 +
            (j < m ? breakCost(tokens[j - 1], tokens[j], starts) : widowCost(tokens.slice(i, j)))
          if (c < cost[k][j]) {
            cost[k][j] = c
            from[k][j] = i
          }
        }
      }
    }
    if (cost[n][m] === Infinity) {
      lines.push(...greedy)
      continue
    }
    const out: string[] = []
    for (let k = n, j = m; k > 0; k--) {
      const i = from[k][j]
      out.unshift(joinTokens(tokens.slice(i, j)))
      j = i
    }
    lines.push(...out)
  }
  return lines
}

/* ---------- 自动缩字号 ---------- */

export interface FitOptions {
  maxWidth: number
  maxHeight: number
  maxLines: number
  /** 字号范围（px） */
  maxSize: number
  minSize: number
  /** 行高倍数 */
  lineHeight: number
  /** 字间距（em），默认 0 */
  tracking?: number
  /** 是否均衡各行长度，默认 true */
  balance?: boolean
}

export interface FitResult {
  size: number
  lines: string[]
  /** 最小字号也放不下时被截断（末尾加省略号） */
  truncated: boolean
  /** 最宽一行的宽度（px） */
  width: number
  /** 文字块总高度 = 行数 × 字号 × 行高 */
  height: number
}

/** 指定字号下一段文字的像素宽度（含字间距） */
export function textWidth(measure: Measure, text: string, size: number, tracking = 0): number {
  const n = Array.from(text).length
  return measure(text) * size + (n > 1 ? tracking * size * (n - 1) : 0)
}

/** 少一行时字号最多再缩小这么多（比例），例如 26px 两行不如 25px 一行 */
const FEWER_LINES_SHRINK = 0.9

/**
 * 在区域内放下文字：从最大字号开始逐级缩小，直到行数和高度都满足；
 * 如果再缩小一点就能少一行，则取少一行的方案；最后按选定字号均衡各行。
 */
export function fitText(text: string, measure: Measure, o: FitOptions): FitResult {
  const content = text.trim()
  const tracking = o.tracking ?? 0
  const result = (size: number, lines: string[], truncated = false): FitResult => ({
    size,
    lines,
    truncated,
    width: Math.max(0, ...lines.map((l) => textWidth(measure, l, size, tracking))),
    height: lines.length * size * o.lineHeight,
  })
  if (!content) return result(o.maxSize, [])

  const widthAt = (size: number) => (s: string) => textWidth(measure, s, size, tracking)
  const linesFor = (size: number) => Math.max(1, Math.min(o.maxLines, Math.floor(o.maxHeight / (size * o.lineHeight) + 1e-6)))

  // 贪心断行的行数随字号单调变化，用它找最大可用字号
  const fits = (size: number) => {
    const w = widthAt(size)
    const lines = wrapText(content, o.maxWidth, w)
    return lines.length <= linesFor(size) && lines.every((l) => w(l) <= o.maxWidth + 0.5) ? lines : null
  }
  for (let size = Math.max(o.minSize, Math.floor(o.maxSize)); size >= o.minSize; size--) {
    let lines = fits(size)
    if (!lines) continue
    const floor = Math.max(o.minSize, Math.ceil(size * FEWER_LINES_SHRINK))
    for (let s = size - 1; lines.length > 1 && s >= floor; s--) {
      const fewer = fits(s)
      if (fewer && fewer.length < lines.length) {
        size = s
        lines = fewer
        break
      }
    }
    return result(size, o.balance === false ? lines : balanceLines(content, o.maxWidth, widthAt(size)))
  }

  // 最小字号仍放不下：保留能放下的行数，最后一行截断加省略号
  const size = o.minSize
  const w = widthAt(size)
  const all = wrapText(content, o.maxWidth, w)
  const keep = all.slice(0, linesFor(size))
  const cut = all.length > keep.length
  let last = keep.pop() ?? ''
  if (cut || w(last) > o.maxWidth) {
    let chars = Array.from(last)
    while (chars.length && w(chars.join('') + '…') > o.maxWidth) chars = chars.slice(0, -1)
    last = chars.join('').replace(/[\s，、,;；:：]+$/u, '') + '…'
  }
  return result(size, [...keep, last], true)
}
