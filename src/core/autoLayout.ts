import { ChangeSet, Text, type ChangeSpec } from '@codemirror/state'
import { getBlock } from '../blocks'
import { toHsl } from './color'
import { fieldOf } from './layoutText'
import { md, stripFrontmatter } from './render'

export const scenes = { auto: '自动推荐', personal: '个人分享', tutorial: '干货教程', event: '活动通知' } as const
export type SceneChoice = keyof typeof scenes
type Scene = Exclude<SceneChoice, 'auto'>

const step = /^(?:第[一二三四五六七八九十\d]+步|步骤\s*[一二三四五六七八九十\d]+|[一二三四五六七八九十\d]+[、．])/
const tip = /^(?:注意(?:事项)?|提示|小结|总结|划重点|提醒)\s*[：:]/
const finished = /(?:至此|到这里|大功告成|就完成了|全部完成|完成以上步骤)/
const editorial = /^(?:封面图?建议|此处插入|配图建议)/
const turn = /^(?:后来|直到|不过|回过头|那一刻|说到底|从那以后)/
const marker = 'jinshu-v1'

interface Unit {
  from: number
  to: number
  kind: 'paragraph' | 'heading' | 'quote' | 'main'
  text: string
  field?: string
  prose?: 'lines' | 'markdown'
}

function bodyTokens(doc: Text) {
  const source = doc.toString()
  const body = stripFrontmatter(source)
  return { offset: doc.lineAt(source.length - body.length).number, tokens: md.parse(body, {}) }
}

/** 只移除由锦书写入且仍闭合的顶层包装。真实正文始终来自当前编辑器。 */
function unwrap(doc: Text) {
  const remove: ChangeSpec[] = []
  if (doc.toString().includes(marker)) {
    const { tokens, offset } = bodyTokens(doc)
    for (const token of tokens) {
      if (token.level || token.type !== 'wx_block' || !token.meta.closed || token.meta.params.auto !== marker || !token.map) continue
      const first = doc.line(offset + token.map[0])
      const last = doc.line(offset + token.map[1] - 1)
      if (last.number <= first.number) continue
      if (last.number === first.number + 1) {
        remove.push({ from: first.from, to: Math.min(doc.length, last.to + 1) })
      } else {
        remove.push({ from: first.from, to: first.to + 1 }, { from: last.from - 1, to: last.to })
      }
    }
  }
  return ChangeSet.of(remove, doc.length)
}

function collect(doc: Text) {
  const { tokens, offset } = bodyTokens(doc)
  const units: Unit[] = []
  let motions = 0
  let orderedSteps = false
  const motionIds = new Set<string>()
  const isGif = (url: string) => /\.gif(?:[?#]|$)|^data:image\/gif[;,]/i.test(url)
  const countEmbedded = (items: typeof tokens) => {
    for (const item of items) {
      if (item.type === 'wx_block') {
        if (item.info.startsWith('gif-')) {
          motions++
          motionIds.add(item.info)
        }
        if (/:::|\.gif|image\/gif/i.test(item.meta.raw)) countEmbedded(md.parse(item.meta.raw, {}))
      }
      if (item.type === 'image' && isGif(item.attrGet('src') ?? '')) motions++
      if ((item.type === 'html_inline' || item.type === 'html_block') && /<img\b/i.test(item.content)) {
        const fragment = document.createElement('template')
        fragment.innerHTML = item.content
        for (const img of fragment.content.querySelectorAll('img')) {
          if (isGif(img.getAttribute('src') ?? '')) motions++
        }
      }
      if (item.children) countEmbedded(item.children)
    }
  }
  countEmbedded(tokens)
  for (const [i, token] of tokens.entries()) {
    if (token.level || !token.map) continue
    const start = doc.line(offset + token.map[0])
    const end = doc.line(offset + token.map[1] - 1)
    const raw = doc.sliceString(start.from, end.to)
    if (/^\s*:::/m.test(raw)) continue
    const inline = tokens[i + 1]
    const lines = raw.split('\n')
    const add = (kind: Unit['kind'], from: number, to: number, text: string, field?: string, prose?: Unit['prose']) =>
      units.push({ kind, from, to, text: text.trim(), field, prose })
    if (token.type === 'heading_open' && (token.tag === 'h1' || token.tag === 'h2' || token.tag === 'h3')) {
      add(token.tag === 'h1' ? 'main' : 'heading', start.from, end.to, inline.content)
    } else if (token.type === 'paragraph_open') {
      const children = (inline.children ?? []).filter(t => t.type !== 'text' || t.content)
      const text = inline.content.trim()
      const plainLines = children.every(t => t.type === 'text' || t.type === 'softbreak')
      const field = lines.length === 1 ? fieldOf(raw)?.[2] : undefined
      const fullyBold = children[0]?.type === 'strong_open' && children.at(-1)?.type === 'strong_close' &&
        children.filter(t => t.type === 'strong_open').length === 1 && children.every(t => t.type !== 'image' && t.type !== 'html_inline')
      const titleText = fullyBold ? text.slice(2, -2) : text
      const shortTitle = lines.length === 1 && titleText.length >= 3 && titleText.length <= 32 &&
        !/[。！？.!?；;：:，,“”「」]/.test(titleText) && !field && !tip.test(titleText)
      const following = tokens[i + 3]
      if (shortTitle && fullyBold) {
        add('heading', start.from, end.to, titleText)
        continue
      }
      if (shortTitle && plainLines && i === 0 && !step.test(text) && following?.type === 'paragraph_open') {
        add('main', start.from, end.to, text)
        continue
      }
      // 普通文本中单个换行也是段落边界。含跨行 Markdown 时保留解析器给出的整体。
      if (plainLines || lines.every(line => fieldOf(line))) {
        for (let n = start.number; n <= end.number; n++) {
          const line = doc.line(n)
          add('paragraph', line.from, line.to, line.text, fieldOf(line.text)?.[2], plainLines ? 'lines' : undefined)
        }
      } else {
        const hasText = children.some(t => t.type === 'text' && t.content.trim() || t.type === 'code_inline')
        add('paragraph', start.from, end.to, text, field, hasText ? 'markdown' : undefined)
      }
    } else if (token.type === 'ordered_list_open') {
      const actions = lines.filter(line => /^\s*\d+[.)]\s+(?:\*\*)?(?:打开|准备|进入|选择|下载|安装|设置|填写|点击|确认|保存|检查|导出)/.test(line))
      if (actions.length >= 2) orderedSteps = true
    } else if (token.type === 'blockquote_open') {
      let j = i + 1
      while (j < tokens.length && tokens[j].level > 0 && ['paragraph_open','inline','paragraph_close'].includes(tokens[j].type)) j++
      if (tokens[j]?.type === 'blockquote_close' && !editorial.test(raw.replace(/^[>\s*\[]+/, ''))) {
        add('quote', start.from, end.to, raw)
      }
    }
  }
  return { units, motions, motionIds, orderedSteps }
}

function fieldKind(label: string) {
  if (label.endsWith('时间')) return 'time'
  if (label.endsWith('地点')) return 'place'
  return 'signup'
}

function gifColor(id: string, primary: string) {
  const [hue, saturation, lightness] = toHsl(primary)
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const options = getBlock(id)?.variants?.options
  if (saturation < 0.18 || chroma < 0.08 || !options?.length) return null
  const distance = (swatch: string) => {
    const diff = Math.abs(hue - toHsl(swatch)[0])
    return Math.min(diff, 360 - diff)
  }
  return options.reduce((a, b) => distance(a.swatch!) <= distance(b.swatch!) ? a : b).value
}

export function autoLayout(source: string, primary: string, choice: SceneChoice = 'auto') {
  const original = Text.of(source.split(/\r?\n/))
  const clean = unwrap(original)
  const doc = clean.apply(original)
  const { units, motions, motionIds, orderedSteps } = collect(doc)
  const shortStep = (u: Unit) => u.text.length <= 36 && step.test(u.text) && !/[。！？]$/.test(u.text)
  const steps = units.filter(shortStep).length
  const groupedEventFields = units.some((u, i) => {
    const next = units[i + 1]
    return u.field && next?.field && fieldKind(u.field) !== fieldKind(next.field) && !doc.sliceString(u.to, next.from).trim()
  })
  const tutorial = orderedSteps || steps >= 2 || units.some(u => (u.kind === 'main' || u.kind === 'heading' || u === units[0]) && u.text.length < 80 && /教程|指南|操作步骤|如何/.test(u.text))
  const suggested: Scene = groupedEventFields ? 'event' : tutorial ? 'tutorial' : 'personal'
  const scene = choice === 'auto' ? suggested : choice
  const insertions = new Map<number, string[]>()
  const summary = { headings: 0, cards: 0, dividers: 0, gifs: 0, paragraphs: 0 }
  const insert = (pos: number, text: string) => {
    const group = insertions.get(pos) ?? []
    group.push(text)
    insertions.set(pos, group)
  }
  const wrap = (from: number, to: number, id: string, kind: string) => {
    insert(from, ':::' + id + '{auto="' + marker + '" kind="' + kind + '" color="' + primary + '"}\n')
    insert(to, '\n:::')
  }
  const size = units.reduce((n, u) => n + u.text.length, 0)
  const decorate = (at: Unit | undefined, id: string) => {
    if (!at || size < 100 || motions + summary.gifs + summary.dividers >= (scene === 'event' ? 2 : 1) || motionIds.has(id)) return
    const color = gifColor(id, primary)
    const material = color ? id : 'divider-dots'
    insert(at.from, ':::' + material + '{auto="' + marker + '" color="' + (color ?? primary) + '"}\n:::\n')
    if (color) summary.gifs++
    else summary.dividers++
  }

  const paragraphs = units.filter(u => u.kind === 'paragraph')
  if (scene === 'personal' && size >= 400 && paragraphs.length >= 4) {
    const middle = paragraphs.slice(1, -1)
    decorate(middle.find(u => turn.test(u.text)) ?? middle[Math.floor(middle.length / 2)], 'gif-wave')
  } else if (scene === 'tutorial') {
    decorate(units.find(u => finished.test(u.text)), 'gif-task-complete')
  } else if (scene === 'event') {
    const notice = units.find(u => /公告|通知/.test(u.text))
    const countdown = units.find(u => /倒计时/.test(u.text))
    decorate(notice, 'gif-notice-speaker')
    if (countdown !== notice || !notice) decorate(countdown, 'gif-countdown-three')
  }

  const titles = { personal: 'title-highlight', tutorial: 'title-leftbar', event: 'title-pill' }
  const lead = scene === 'personal' && size >= 400 && paragraphs.length >= 5 &&
    steps < 2 && !units.some(u => u.kind === 'heading')
    ? paragraphs.find(u => u.prose)
    : undefined
  let emphasized = 0
  const prose: Unit[] = []
  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    if (u.kind === 'main' || u.kind === 'heading' || (steps >= 2 && shortStep(u) && u.kind === 'paragraph')) {
      wrap(u.from, u.to, titles[scene], u.kind === 'main' ? 'main' : 'heading')
      summary.headings++
    } else if (scene === 'event' && u.field) {
      let end = u.to
      while (units[i + 1]?.field && !doc.sliceString(end, units[i + 1].from).trim() && !insertions.has(units[i + 1].from)) end = units[++i].to
      wrap(u.from, end, 'layout-text', 'fields')
      summary.cards++
    } else if (u.kind === 'quote' && scene === 'personal') {
      wrap(u.from, u.to, 'quote-big', 'quote')
      summary.cards++
    } else if (scene === 'personal' && u.kind === 'paragraph' && emphasized < 2 && u.text.length < 96 &&
      (/^[“「].+[”」]$/.test(u.text) || /^(?:我终于明白|我才明白|这让我明白|说到底)[，：]/.test(u.text))) {
      wrap(u.from, u.to, 'card-border', 'emphasis')
      summary.cards++
      emphasized++
    } else if (u.kind === 'paragraph' && emphasized < 3 && tip.test(u.text.replace(/[*_]/g, ''))) {
      wrap(u.from, u.to, scene === 'tutorial' ? 'card-dashed' : 'card-border', 'tip')
      summary.cards++
      emphasized++
    } else if (u === lead) {
      wrap(u.from, u.to, 'layout-text', 'lead')
      summary.cards++
    } else if (u.kind === 'paragraph' && u.prose) {
      prose.push(u)
      summary.paragraphs++
    }
  }
  // 连续自然段共用一层排版，避免原稿每句话都夹上一对素材标记。
  for (let i = 0; i < prose.length; i++) {
    const first = prose[i]
    let end = first.to
    while (prose[i + 1] && prose[i + 1].prose === first.prose && !insertions.has(prose[i + 1].from) && !doc.sliceString(end, prose[i + 1].from).trim()) {
      end = prose[++i].to
    }
    wrap(first.from, end, 'layout-text', first.prose === 'lines' ? scene : scene + '-rich')
  }
  const add = ChangeSet.of([...insertions].sort(([a], [b]) => a - b).map(([from, parts]) => ({ from, insert: parts.join('') })), doc.length)
  const markdown = add.apply(doc).sliceString(0, undefined, source.includes('\r\n') ? '\r\n' : '\n')
  const changes = markdown === source ? ChangeSet.empty(original.length) : clean.compose(add)
  return { scene, markdown, changes, summary }
}
