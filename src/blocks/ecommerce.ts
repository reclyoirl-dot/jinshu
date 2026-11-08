import { colorKit, isValidHex, type ColorKit } from '../core/color'
import type { BlockContext, BlockDef } from '../core/types'
import { compact, esc, extractImages, html, lines, SAMPLE_IMG, splitFirst } from './_utils'

/**
 * 双十一 / 电商素材包：倒计时、秒杀、优惠券、红包、到手价、满减规则、好物清单、下单引导等。
 * 默认使用独立于文章主题的双十一红橙配色；传入 color 参数时整套配色跟随 ctx.color。
 */

const RED = '#e8402f'
const ORANGE = '#ff8a1f'
const GOLD = '#ffd36a'

interface Palette extends ColorKit {
  /** 辅助色：默认橙色，自定义主色时取主色的浅一档 */
  accent: string
  /** 主色底上的点缀色：默认金色，自定义主色时取主色的浅色 */
  gold: string
}

function palette(params: Record<string, string>, ctx: BlockContext): Palette {
  const custom = !!params.color && isValidHex(params.color)
  const c = custom ? ctx.color : colorKit(RED)
  return { ...c, accent: custom ? c.tint(0.25) : ORANGE, gold: custom ? c.tint(0.78) : GOLD }
}

const NUM_FONT = `'DIN Alternate', 'Helvetica Neue', Arial, sans-serif`
const MONO_FONT = `Menlo, Consolas, 'Courier New', monospace`

/** 价格参数转数字：允许带 ¥ / 元 / 千分位，非数字返回 null */
function toNum(s: string | undefined): number | null {
  if (!s?.trim()) return null
  const n = Number(s.replace(/[¥￥元,，\s]/g, ''))
  return Number.isFinite(n) ? n : null
}

/** 金额显示：整数原样，小数最多两位并去掉末尾的 0 */
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ''))

/** 数字金额加 ¥，其它文字（如「面议」）原样转义 */
const money = (s: string) => {
  const n = toNum(s)
  return n === null ? esc(s) : `¥${fmt(n)}`
}

/** 按 ｜ 或 | 切分一行里的字段 */
const fields = (line: string) => line.split(/\s*[｜|]\s*/).map((f) => f.trim())

/* ---------- SVG 工具（写法与 svg.ts 一致：无 id、文字手动换行） ---------- */

const FONT = `-apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif`

const svg = (w: number, h: number, body: string) =>
  html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="display: block; width: 100%; height: auto;" font-family="${FONT}">${body}</svg>`

const wrap = (inner: string) => html`<section style="margin: 1.4em 0; line-height: 0;">${inner}</section>`

/** 估算文字宽度：中文 1em，英文数字约 0.58em */
const units = (s: string) => Array.from(s).reduce((n, ch) => n + (/[\u0000-ÿ]/.test(ch) ? 0.58 : 1), 0)

/** 不能出现在行首的标点（避头点） */
const NO_LINE_START = /[，。、；：？！）》」』”’,.;:?!)]/

/**
 * 按宽度把文字切成多行（SVG 文本不会自动换行）。
 * 中文按字断行；连续的英文数字（如 11.11、20:00）当作一个词，不从中间拆开，太长时才逐字断。
 */
function wrapText(s: string, maxUnits: number): string[] {
  const out: string[] = []
  for (const para of s.split(/\n+/)) {
    const tokens = (para.trim().match(/[!-ÿ]+|\s+|[\s\S]/gu) ?? []).flatMap((t) => (units(t) > maxUnits ? Array.from(t) : [t]))
    let line = ''
    let w = 0
    for (const tok of tokens) {
      const space = /^\s+$/.test(tok)
      if (w + units(tok) > maxUnits && line.trim() && !space && !NO_LINE_START.test(tok.charAt(0))) {
        out.push(line.trim())
        line = ''
        w = 0
      }
      if (space && !line) continue
      line += tok
      w += units(tok)
    }
    if (line.trim()) out.push(line.trim())
  }
  return out
}

/** 去掉 Markdown 标记，SVG 里只能放纯文本 */
const plain = (s: string) =>
  s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~#>]/g, '')
    .trim()

const fitSize = (text: string, max: number, width: number) => Math.max(10, Math.min(max, Math.floor(width / Math.max(1, units(text)))))

const numeric = (s: string | undefined, fallback: number, min: number, max: number) => {
  const n = Number(s?.trim().replace(/[%％]/g, ''))
  return Math.max(min, Math.min(max, s?.trim() && Number.isFinite(n) ? n : fallback))
}

const textLines = (ls: string[], x: number, y: number, size: number, lh: number, fill: string, anchor = 'start', weight = 'normal') =>
  ls
    .map((l, i) => html`<text x="${x}" y="${y + i * lh}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${esc(l)}</text>`)
    .join('')

/** 按钮文字超过 3 个字时拆成上下两行（竖排券根更好看） */
function twoLines(s: string): string[] {
  const chars = Array.from(s.trim())
  if (units(s) <= 3) return [s.trim()]
  const k = Math.ceil(chars.length / 2)
  return [chars.slice(0, k).join('').trim(), chars.slice(k).join('').trim()].filter(Boolean)
}

/** 四角星点缀 */
const sparkle = (x: number, y: number, s: number, fill: string, begin: number) =>
  html`<path transform="translate(${x} ${y})" d="M0,${-s} Q0,0 ${s},0 Q0,0 0,${s} Q0,0 ${-s},0 Q0,0 0,${-s}Z" fill="${fill}">
    <animate attributeName="opacity" values="0.2;1;0.2" dur="1.6s" begin="${begin}s" repeatCount="indefinite"/></path>`

/** 小票条形码：由编号算出固定的粗细序列，纯装饰 */
function barcode(seed: string): string {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  return Array.from({ length: 34 }, () => {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0
    const w = 1 + ((h >>> 16) % 3)
    const gap = 1 + ((h >>> 24) % 2)
    return html`<span style="display: inline-block; width: ${w}px; height: 28px; margin-right: ${gap}px; background: #3a3330; vertical-align: top;"></span>`
  }).join('')
}

const COLOR_PARAM = { key: 'color', label: '主色', type: 'color' } as const

const blocks: BlockDef[] = [
  {
    id: 'ec-countdown-title',
    name: '双十一 · 翻牌倒计时',
    category: 'title',
    tags: ['电商', '节日', '双十一', '色彩'],
    example: ':::ec-countdown-title{days="03" sub="DOUBLE 11 · 好价季" date="11月11日 00:00 准时开抢"}\n购物车攒了一年，就等今晚\n:::',
    params: [
      { key: 'days', label: '倒计时数字', type: 'text', placeholder: '03' },
      { key: 'unit', label: '单位', type: 'text', placeholder: '天' },
      { key: 'lead', label: '数字前的文字', type: 'text', placeholder: '距开抢还有' },
      { key: 'sub', label: '眉题', type: 'text', placeholder: 'DOUBLE 11' },
      { key: 'date', label: '开抢时间', type: 'text', placeholder: '留空则不显示' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const digits = Array.from((params.days ?? '03').trim() || '03').slice(0, 4)
      // 下半截叠一层半透明内阴影，做出翻页时钟的上下两片
      const tile = (d: string) =>
        html`<span style="display: inline-block; min-width: 38px; margin: 0 3px; padding: 4px 6px; box-sizing: border-box; border-radius: 6px; background: ${c.main}; color: #fff; font-size: 30px; font-weight: 800; line-height: 1.3; font-family: ${NUM_FONT}; vertical-align: middle; box-shadow: inset 0 -21px 0 rgba(0,0,0,0.12), 0 3px 0 ${c.shade(0.3)};">${esc(d)}</span>`
      const date = params.date ?? '11月11日 00:00 准时开抢'
      const sub = params.sub ?? 'DOUBLE 11'
      return html`<section style="margin: 28px 0 20px; text-align: center; overflow-wrap: anywhere;">
        ${sub && html`<section style="font-size: 12px; letter-spacing: 3px; color: ${c.accent}; line-height: 1.5;">— ${esc(sub)} —</section>`}
        <section style="margin-top: 8px; font-size: ${ctx.fontSize * 1.45}px; font-weight: bold; color: ${c.main}; line-height: 1.5;">${ctx.renderInline(raw.trim() || '双十一，好价开抢')}</section>
        <section style="margin-top: 14px; line-height: 1.5;"><span style="margin-right: 6px; font-size: 13px; color: #666; vertical-align: middle;">${esc(params.lead ?? '距开抢还有')}</span>${digits.map(tile)}<span style="margin-left: 6px; font-size: 14px; font-weight: bold; color: ${c.main}; vertical-align: middle;">${esc(params.unit ?? '天')}</span></section>
        ${date && html`<section style="margin-top: 14px; line-height: 1.5;"><span style="display: inline-block; padding: 3px 14px; border: 1px solid ${c.tint(0.55)}; border-radius: 999px; background: ${c.tint(0.95)}; color: ${c.shade(0.15)}; font-size: 12px; line-height: 1.6;">⏰ ${esc(date)}</span></section>`}
      </section>`
    },
  },
  {
    id: 'ec-tag-title',
    name: '价签分会场标题',
    category: 'title',
    tags: ['电商', '编号', '简约'],
    example: ':::ec-tag-title{no="01" sub="数码家电分会场"}\n提升效率的桌面好物\n:::',
    params: [{ key: 'no', label: '序号', type: 'text', placeholder: '01' }, { key: 'sub', label: '副标题', type: 'text' }, COLOR_PARAM],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      return html`<section style="margin: 28px 0 16px; display: flex; align-items: center; overflow-wrap: anywhere;">
        <section style="flex-shrink: 0; display: flex; align-items: center; line-height: 0;">
          <span style="display: inline-block; width: 0; height: 0; border-top: 20px solid transparent; border-bottom: 20px solid transparent; border-right: 14px solid ${c.main};"></span>
          <span style="display: inline-block; height: 40px; padding: 0 12px 0 4px; border-radius: 0 6px 6px 0; background: ${c.main}; color: #fff; font-size: 20px; font-weight: 800; line-height: 40px; font-family: ${NUM_FONT}; white-space: nowrap;"><span style="display: inline-block; width: 6px; height: 6px; margin-right: 7px; border-radius: 50%; background: #fff; vertical-align: middle;"></span>${esc(params.no ?? '01')}</span>
        </section>
        <section style="flex: 1; min-width: 0; margin-left: 12px; padding-bottom: 6px; border-bottom: 1px dashed ${c.tint(0.5)};">
          <section style="font-size: ${ctx.fontSize * 1.2}px; font-weight: bold; color: #222; line-height: 1.5;">${ctx.renderInline(raw.trim())}</section>
          ${params.sub && html`<section style="margin-top: 2px; font-size: 12px; letter-spacing: 1px; color: ${c.accent}; line-height: 1.5;">${esc(params.sub)}</section>`}
        </section>
      </section>`
    },
  },
  {
    id: 'ec-flash-sale',
    name: '限时秒杀 · 闪电横幅',
    category: 'svg',
    tags: ['电商', '节日', '双十一', '动态'],
    example: ':::ec-flash-sale{time="20:00 场" sold="76"}\n头戴降噪耳机 · 秒杀价 599 元\n:::',
    params: [
      { key: 'label', label: '左侧大字', type: 'text', placeholder: '限时秒杀' },
      { key: 'time', label: '场次', type: 'text', placeholder: '20:00 场' },
      { key: 'sold', label: '已抢百分比', type: 'number', placeholder: '76' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const title = wrapText(plain(raw) || '爆款好物限时直降', 164 / 14).slice(0, 2)
      const sold = Math.round(numeric(params.sold, 76, 0, 100))
      const label = params.label ?? '限时秒杀'
      const barY = 38 + (title.length - 1) * 20
      const h = barY + 40
      const fillW = (164 * sold) / 100
      const ls = fitSize(label, 18, 76)
      const hint = sold >= 90 ? '即将售罄' : sold >= 60 ? '库存告急' : '正在疯抢'
      const stripes = Array.from({ length: Math.ceil((112 + h) / 20) + 2 }, (_, i) => html`<path d="M${i * 20 - 20},0 h9 l${-h / 2},${h} h-9 Z"/>`).join('')
      return wrap(
        svg(
          300,
          h,
          html`<path d="M112,0.5 H288 Q299.5,0.5 299.5,12 V${h - 12} Q299.5,${h - 0.5} 288,${h - 0.5} H112 Z" fill="${c.tint(0.94)}" stroke="${c.tint(0.75)}"/>
          <path d="M12,0 H112 V${h} H12 Q0,${h} 0,${h - 12} V12 Q0,0 12,0 Z" fill="${c.main}"/>
          <svg x="0" y="0" width="112" height="${h}" viewBox="0 0 112 ${h}"><g fill="#fff" fill-opacity="0.1">${stripes}
            <animateTransform attributeName="transform" type="translate" from="0 0" to="20 0" dur="1s" repeatCount="indefinite"/></g></svg>
          <path transform="translate(12 ${h / 2 - 16})" d="M7,0 L0,11 H5.5 L3.5,20 L12,7.5 H6.8 L9.5,0 Z" fill="${c.gold}">
            <animate attributeName="opacity" values="1;0.25;1" dur="0.9s" repeatCount="indefinite"/></path>
          <text x="28" y="${h / 2 - 1}" font-size="${ls}" font-weight="bold" font-style="italic" fill="#fff">${esc(label)}</text>
          <text x="60" y="${h / 2 + 19}" font-size="11" text-anchor="middle" fill="${c.gold}" letter-spacing="1">${esc(params.time ?? '20:00 场')}</text>
          ${textLines(title, 124, 24, 14, 20, '#333', 'start', 'bold')}
          <rect x="124" y="${barY}" width="164" height="8" rx="4" fill="${c.tint(0.8)}"/>
          <rect x="124" y="${barY}" width="0" height="8" rx="4" fill="${c.main}">
            <animate attributeName="width" from="0" to="${fillW.toFixed(1)}" dur="1.4s" begin="0.3s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.2 0.8 0.2 1"/></rect>
          <svg x="124" y="${barY}" width="${fillW.toFixed(1)}" height="8" viewBox="0 0 ${fillW.toFixed(1)} 8"><rect x="-24" y="0" width="18" height="8" fill="#fff" fill-opacity="0.45">
            <animate attributeName="x" from="-24" to="${fillW.toFixed(1)}" dur="1.4s" begin="1.8s" repeatCount="indefinite"/></rect></svg>
          <text x="124" y="${barY + 25}" font-size="11" fill="${c.accent}">🔥 ${hint}</text>
          <text x="288" y="${barY + 25}" font-size="11" font-weight="bold" text-anchor="end" fill="${c.main}">已抢 ${sold}%</text>`,
        ),
      )
    },
  },
  {
    id: 'ec-coupon',
    name: '点击领取优惠券',
    category: 'svg',
    tags: ['电商', '节日', '双十一', '动态', '互动'],
    example: ':::ec-coupon{amount="50" cond="满 299 可用"}\n全店通用券\n11.10 20:00 — 11.11 23:59\n:::',
    params: [
      { key: 'amount', label: '面额', type: 'text', placeholder: '50' },
      { key: 'cond', label: '使用门槛', type: 'text', placeholder: '满 299 可用' },
      { key: 'button', label: '按钮文字', type: 'text', placeholder: '立即领取' },
      { key: 'done', label: '领取后文字', type: 'text', placeholder: '已领取 ✓' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const { first, rest } = splitFirst(raw)
      const name = wrapText(plain(first) || '全店通用券', 104 / 13).slice(0, 2)
      const valid = wrapText(plain(rest) || '11.11 当天可用', 104 / 10.5).slice(0, 2)
      const amount = (params.amount ?? '50').trim() || '50'
      const as = Math.min(32, Math.floor(70 / (units(amount) + 0.6)))
      const cond = params.cond ?? '满 299 可用'
      const btn = twoLines(params.button ?? '立即领取')
      const done = twoLines(params.done ?? '已领取 ✓')
      const bg = c.tint(0.95)
      // 券面 y 12–108，中线 60；中间文字块整体垂直居中
      const blockH = name.length * 18 + 4 + valid.length * 15
      const top = 60 - blockH / 2 + 12
      const stub = 'M225,12 H276 Q288,12 288,24 V96 Q288,108 276,108 H225 A7,7 0 0 0 218,101 V19 A7,7 0 0 0 225,12 Z'
      const stubText = (ls: string[], size: number, fill: string) => textLines(ls, 253, 66 - (ls.length - 1) * 10, size, 20, fill, 'middle', 'bold')
      return wrap(
        svg(
          300,
          142,
          // 点击交互：所有点击都落在最内层的透明矩形上，冒泡到「已领取」层和弹跳层，两层动画同时触发
          html`<rect x="0" y="0" width="300" height="142" rx="14" fill="${bg}"/>
          <path d="M24,12 H211 A7,7 0 0 0 218,19 V101 A7,7 0 0 0 211,108 H24 Q12,108 12,96 V24 Q12,12 24,12 Z" fill="#fff" stroke="${c.tint(0.7)}"/>
          <path d="${stub}" fill="${c.main}"/>
          <line x1="218" y1="23" x2="218" y2="97" stroke="${bg}" stroke-width="1.5" stroke-dasharray="3 3"/>
          <text x="54" y="64" text-anchor="middle" fill="${c.main}" font-weight="bold"><tspan font-size="15">¥</tspan><tspan font-size="${as}" font-family="${NUM_FONT}">${esc(amount)}</tspan></text>
          <text x="54" y="84" font-size="${fitSize(cond, 11, 76)}" text-anchor="middle" fill="${c.shade(0.1)}">${esc(cond)}</text>
          <line x1="96" y1="30" x2="96" y2="90" stroke="${c.tint(0.85)}"/>
          ${textLines(name, 106, top, 13, 18, '#333', 'start', 'bold')}
          ${textLines(valid, 106, top + name.length * 18 + 4, 10.5, 15, '#999')}
          <rect x="229" y="34" width="48" height="52" rx="8" fill="none" stroke="${c.gold}" stroke-width="1.5">
            <animate attributeName="stroke-opacity" values="0.15;0.9;0.15" dur="1.6s" repeatCount="indefinite"/></rect>
          ${stubText(btn, 15, '#fff')}
          <text x="150" y="131" font-size="11" text-anchor="middle" fill="#999">轻点右侧按钮，把券放进卡包</text>
          <g opacity="0">
            <path d="${stub}" fill="${c.tint(0.86)}"/>
            <rect x="20" y="116" width="260" height="22" fill="${bg}"/>
            <text x="150" y="131" font-size="11" text-anchor="middle" fill="${c.main}">领取成功 · 下单时自动抵扣</text>
            <g transform="translate(253 60)">
              <g>
                <g transform="translate(-253 -60)">${stubText(done, 15, c.shade(0.1))}</g>
                <rect x="-300" y="-100" width="600" height="300" fill="#fff" fill-opacity="0"/>
                <animateTransform attributeName="transform" type="scale" values="1.35;0.92;1" keyTimes="0;0.6;1" dur="0.45s" begin="click" restart="never" fill="freeze"/>
              </g>
            </g>
            <animate attributeName="opacity" from="0" to="1" dur="0.3s" begin="click" restart="never" fill="freeze"/>
          </g>`,
        ),
      )
    },
  },
  {
    id: 'ec-red-packet',
    name: '点击拆红包',
    category: 'svg',
    tags: ['电商', '节日', '双十一', '动态', '互动'],
    example: ':::ec-red-packet{amount="11.11" label="无门槛红包" from="锦书好物社"}\n下单自动抵扣\n可与跨店满减叠加使用\n:::',
    params: [
      { key: 'amount', label: '金额', type: 'text', placeholder: '11.11' },
      { key: 'label', label: '红包说明', type: 'text', placeholder: '无门槛红包' },
      { key: 'from', label: '红包来自', type: 'text', placeholder: '锦书好物社' },
      { key: 'button', label: '拆字', type: 'text', placeholder: '拆' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const bg = c.tint(0.95)
      const amount = (params.amount ?? '11.11').trim() || '11.11'
      const label = params.label ?? '无门槛红包'
      const msg = wrapText(plain(raw), 150 / 12).slice(0, 3)
      const as = Math.min(34, Math.floor(130 / (units(amount) + 0.6)))
      const cardBottom = msg.length ? 156 + (msg.length - 1) * 19 + 16 : 148
      const cardH = cardBottom - 34
      const envBottom = Math.max(196, cardBottom + 14)
      const h = envBottom + 34
      const cy = 34 + cardH / 2
      const lw = units(label) * 11 + 18
      const btn = Array.from((params.button ?? '拆').trim() || '拆')[0]
      // 以卡片中心为原点弹出：scale(s) 配合 translate(c·(1−s))，两条动画关键帧一致，中心点保持不动
      const pop = [0.6, 1.06, 1]
      return wrap(
        svg(
          300,
          h,
          // 点击后：封口与「拆」淡出（只动 fill-opacity，不影响内层），内层红包卡弹出；
          // 透明点击层放在最内层，任意位置的点击都会冒泡到这两层。
          html`<rect x="0" y="0" width="300" height="${h}" rx="14" fill="${bg}"/>
          <rect x="78" y="14" width="144" height="${envBottom - 14}" rx="12" fill="${c.main}"/>
          <text x="150" y="${envBottom - 40}" font-size="13" font-weight="bold" letter-spacing="2" text-anchor="middle" fill="${c.gold}">11.11</text>
          <text x="150" y="${envBottom - 20}" font-size="11" text-anchor="middle" fill="${c.gold}" fill-opacity="0.85">${esc(params.from ?? '锦书好物社')}</text>
          <text x="150" y="${h - 12}" font-size="12" text-anchor="middle" fill="#999">轻点「${esc(btn)}」，看看你的双十一手气</text>
          <g>
            <path d="M78,26 Q78,14 90,14 H210 Q222,14 222,26 V64 Q150,102 78,64 Z" fill="${c.shade(0.14)}"/>
            <circle cx="150" cy="84" r="22" fill="${c.gold}">
              <animate attributeName="r" values="22;25;22" dur="1.4s" repeatCount="indefinite"/></circle>
            <text x="150" y="91" font-size="20" font-weight="bold" text-anchor="middle" fill="${c.shade(0.3)}">${esc(btn)}</text>
            <g opacity="0" fill-opacity="1">
              <rect x="20" y="${envBottom + 6}" width="260" height="24" fill="${bg}"/>
              <text x="150" y="${h - 12}" font-size="12" text-anchor="middle" fill="${c.main}">红包已到账 · 下单自动抵扣</text>
              <rect x="62" y="34" width="176" height="${cardH}" rx="12" fill="#fff" stroke="${c.gold}" stroke-width="2"/>
              <text x="150" y="64" font-size="12" letter-spacing="2" text-anchor="middle" fill="#999">恭喜获得</text>
              <text x="150" y="106" text-anchor="middle" fill="${c.main}" font-weight="bold"><tspan font-size="16">¥</tspan><tspan font-size="${as}" font-family="${NUM_FONT}">${esc(amount)}</tspan></text>
              <rect x="${150 - lw / 2}" y="116" width="${lw}" height="18" rx="9" fill="${c.tint(0.9)}"/>
              <text x="150" y="129" font-size="11" text-anchor="middle" fill="${c.shade(0.1)}">${esc(label)}</text>
              ${textLines(msg, 150, 156, 12, 19, '#666', 'middle')}
              ${sparkle(52, 40, 6, c.gold, 0)}${sparkle(248, 58, 5, c.gold, 0.5)}${sparkle(46, cardBottom - 16, 4, c.accent, 0.9)}${sparkle(252, cardBottom - 6, 6, c.gold, 0.3)}
              <rect x="-150" y="-150" width="600" height="${h + 300}" fill="#fff" fill-opacity="0"/>
              <animate attributeName="opacity" from="0" to="1" dur="0.35s" begin="click+0.1s" restart="never" fill="freeze"/>
              <animateTransform attributeName="transform" type="translate" values="${pop.map((s) => `${fmt(150 * (1 - s))} ${fmt(cy * (1 - s))}`).join(';')}" keyTimes="0;0.7;1" dur="0.45s" begin="click+0.1s" restart="never" fill="freeze" additive="sum"/>
              <animateTransform attributeName="transform" type="scale" values="${pop.join(';')}" keyTimes="0;0.7;1" dur="0.45s" begin="click+0.1s" restart="never" fill="freeze" additive="sum"/>
            </g>
            <animate attributeName="fill-opacity" from="1" to="0" dur="0.3s" begin="click" restart="never" fill="freeze"/>
          </g>`,
        ),
      )
    },
  },
  {
    id: 'ec-price-compare',
    name: '到手价对比卡',
    category: 'body',
    tags: ['电商', '色彩', '简约'],
    example: `:::ec-price-compare{original="1299" price="899" label="双十一到手价" note="叠加跨店满减与店铺券后的价格，以下单页实际显示为准"}\n![头戴降噪耳机](${SAMPLE_IMG('ec-price-compare-headphone')})\n头戴降噪耳机 · 云雾白\n40 小时长续航，通勤地铁里也能安静听完一张专辑。\n:::`,
    params: [
      { key: 'original', label: '原价', type: 'text', placeholder: '1299' },
      { key: 'price', label: '到手价', type: 'text', placeholder: '899' },
      { key: 'was', label: '原价说明', type: 'text', placeholder: '日常价' },
      { key: 'label', label: '到手价说明', type: 'text', placeholder: '到手价' },
      { key: 'note', label: '备注', type: 'text' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const { images, text } = extractImages(raw)
      const { first, rest } = splitFirst(text)
      const original = params.original ?? '1299'
      const price = params.price ?? '899'
      const o = toNum(original)
      const p = toNum(price)
      const save = o !== null && p !== null && o > p ? o - p : null
      const off = save !== null && o ? Math.floor((p! / o) * 100) / 10 : null
      const img = images[0]
      return html`<section style="margin: 1.5em 0; border: 2px solid ${c.main}; border-radius: 14px; overflow: hidden; background: #fff; overflow-wrap: anywhere;">
        ${img && html`<img src="${esc(img.src)}" alt="${esc(img.alt)}" style="display: block; width: 100%; height: auto; margin: 0; border-radius: 0;">`}
        <section style="padding: 16px 16px 14px;">
          ${first && html`<section style="font-size: ${ctx.fontSize * 1.15}px; font-weight: bold; color: #222; line-height: 1.6;">${ctx.renderInline(first)}</section>`}
          ${rest && html`<section style="margin-top: 4px; font-size: ${ctx.fontSize * 0.9}px; color: #777; line-height: 1.75;">${compact(ctx.render(rest), 'margin: 0.2em 0;')}</section>`}
          <section style="margin-top: 14px; display: flex; align-items: center; padding: 12px 14px; border-radius: 10px; background: ${c.tint(0.94)};">
            <section style="flex: 1; min-width: 0;">
              <section style="font-size: 12px; color: #999; line-height: 1.5;">${esc(params.was ?? '日常价')}</section>
              <section style="font-size: 18px; color: #999; text-decoration: line-through; line-height: 1.5; font-family: ${NUM_FONT};">${money(original)}</section>
            </section>
            <section style="flex: 0 0 auto; margin: 0 10px; font-size: 20px; color: ${c.tint(0.45)}; line-height: 1.5;">→</section>
            <section style="flex: 1.4; min-width: 0; text-align: right;">
              <section style="font-size: 12px; font-weight: bold; color: ${c.main}; line-height: 1.5;">${esc(params.label ?? '到手价')}</section>
              <section style="color: ${c.main}; line-height: 1.3; font-family: ${NUM_FONT}; font-weight: 800;">${p === null ? html`<span style="font-size: 26px; line-height: 1.5;">${esc(price)}</span>` : html`<span style="font-size: 16px;">¥</span><span style="font-size: 34px;">${fmt(p)}</span>`}</section>
            </section>
          </section>
          ${save !== null && html`<section style="margin-top: 10px; line-height: 1.5;"><span style="display: inline-block; padding: 2px 10px; border-radius: 999px; background: ${c.main}; color: #fff; font-size: 12px; font-weight: bold; line-height: 1.6;">立省 ¥${fmt(save)}</span>${off !== null && off < 10 && html`<span style="margin-left: 8px; font-size: 12px; font-weight: bold; color: ${c.accent};">约 ${fmt(off)} 折</span>`}</section>`}
          ${params.note && html`<section style="margin-top: 8px; font-size: 12px; color: #999; line-height: 1.7;">${esc(params.note)}</section>`}
        </section>
      </section>`
    },
  },
  {
    id: 'ec-rules',
    name: '满减叠加规则卡',
    category: 'body',
    tags: ['电商', '节日', '双十一', '教程'],
    example: ':::ec-rules{title="今年的优惠这样叠" result="一件 599 元的羽绒服：599 − 50（跨店满减）− 30（店铺券）− 20（红包）= 到手 499 元"}\n跨店满减：每满 300 减 50，上不封顶\n店铺优惠券：满 399 减 30，每人限领 1 张\n平台红包：每天可抽，下单时自动抵扣\n会员折扣：部分商品再享 95 折\n:::',
    params: [
      { key: 'title', label: '标题', type: 'text', placeholder: '优惠怎么叠' },
      { key: 'tag', label: '右上角标签', type: 'text', placeholder: '按顺序叠加' },
      { key: 'result', label: '算一算', type: 'text', placeholder: '留空则不显示' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const rows = lines(raw).map((l) => {
        const i = l.search(/[:：]/)
        return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : { label: '', value: l }
      })
      return html`<section style="margin: 1.5em 0; border: 1px solid ${c.tint(0.6)}; border-radius: 12px; overflow: hidden; background: #fff; overflow-wrap: anywhere;">
        <section style="display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; background: ${c.main}; color: #fff;">
          <section style="font-size: ${ctx.fontSize * 1.1}px; font-weight: bold; line-height: 1.5;">${esc(params.title ?? '优惠怎么叠')}</section>
          <span style="flex-shrink: 0; margin-left: 10px; padding: 1px 8px; border: 1px solid ${c.gold}; border-radius: 4px; color: ${c.gold}; font-size: 12px; line-height: 1.6;">${esc(params.tag ?? '按顺序叠加')}</span>
        </section>
        <section style="padding: 16px 16px 2px;">
          ${rows.map(
            (r, i) => html`<section style="display: flex; align-items: stretch;">
              <section style="flex: 0 0 24px; display: flex; flex-direction: column; align-items: center;">
                <span style="display: block; width: 24px; height: 24px; border-radius: 50%; background: ${c.main}; color: #fff; font-size: 13px; font-weight: bold; line-height: 24px; text-align: center; font-family: ${NUM_FONT};">${i + 1}</span>
                ${i < rows.length - 1 && html`<span style="display: block; flex: 1; width: 2px; min-height: 8px; margin: 4px 0; background: ${c.tint(0.75)};"></span>`}
              </section>
              <section style="flex: 1; min-width: 0; margin-left: 12px; padding: 1px 0 14px; font-size: ${ctx.fontSize * 0.95}px; color: #555; line-height: 1.7;">${r.label && html`<span style="font-weight: bold; color: ${c.shade(0.2)};">${ctx.renderInline(r.label)}</span><span style="margin: 0 6px; color: ${c.tint(0.45)};">·</span>`}${ctx.renderInline(r.value)}</section>
            </section>`,
          )}
        </section>
        ${params.result && html`<section style="margin: 0 16px 16px; padding: 10px 12px; border-left: 4px solid ${c.main}; border-radius: 4px 8px 8px 4px; background: ${c.tint(0.93)}; font-size: ${ctx.fontSize * 0.92}px; color: #444; line-height: 1.8;"><span style="font-weight: bold; color: ${c.main};">算一算：</span>${esc(params.result)}</section>`}
      </section>`
    },
  },
  {
    id: 'ec-goods-list',
    name: '好物清单 · 购物小票',
    category: 'body',
    tags: ['电商', '节日', '双十一', '简约'],
    example: ':::ec-goods-list{title="双十一囤货小票" no="NO.1111"}\n羊毛混纺围巾｜亲肤不扎，通勤百搭｜129\n人体工学椅｜久坐不累，腰背有支撑｜899\n手冲咖啡套装｜周末在家的仪式感｜239\n大容量保温杯｜一杯热水陪你开完会｜89\n:::',
    params: [
      { key: 'title', label: '标题', type: 'text', placeholder: '好物清单' },
      { key: 'no', label: '小票编号', type: 'text', placeholder: 'NO.1111' },
      { key: 'note', label: '底部小字', type: 'text', placeholder: '理性消费 · 按需下单' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const isPrice = (s: string) => toNum(s) !== null || /[¥￥元]/.test(s)
      // 每行：名称｜卖点｜价格；只有两段时，按第二段像不像价格来判断
      const items = lines(raw).map((l) => {
        const f = fields(l)
        if (f.length >= 3) return { name: f[0], point: f.slice(1, -1).join(' · '), price: f[f.length - 1] }
        if (f.length === 2) return isPrice(f[1]) ? { name: f[0], point: '', price: f[1] } : { name: f[0], point: f[1], price: '' }
        return { name: f[0], point: '', price: '' }
      })
      const nums = items.map((it) => toNum(it.price))
      const total = items.length && nums.every((n) => n !== null) ? nums.reduce<number>((a, b) => a + (b ?? 0), 0) : null
      const no = params.no ?? 'NO.1111'
      const line = '#e2d6ca'
      return html`<section style="margin: 1.5em 0; padding: 18px 16px 14px; border: 1px solid #eee3d8; border-top: 4px solid ${c.main}; border-radius: 4px 4px 12px 12px; background: #fffdf8; box-shadow: 0 2px 10px rgba(0,0,0,0.05); overflow-wrap: anywhere;">
        <section style="text-align: center;">
          <section style="font-size: ${ctx.fontSize * 1.15}px; font-weight: bold; letter-spacing: 2px; color: ${c.main}; line-height: 1.5;">${esc(params.title ?? '好物清单')}</section>
          <section style="margin-top: 2px; font-size: 11px; letter-spacing: 1px; color: #a89a8c; line-height: 1.5; font-family: ${MONO_FONT};">${esc(no)} · ${items.length} ITEMS</section>
        </section>
        <section style="margin-top: 12px; border-top: 1px dashed ${line};">
          ${items.map(
            (it, i) => html`<section style="display: flex; align-items: flex-start; padding: 10px 0; ${i < items.length - 1 ? `border-bottom: 1px dashed ${line};` : ''}">
              <span style="flex: 0 0 28px; font-size: 12px; font-weight: bold; color: ${c.tint(0.35)}; line-height: 1.8; font-family: ${MONO_FONT};">${String(i + 1).padStart(2, '0')}</span>
              <section style="flex: 1; min-width: 0;">
                <section style="font-size: ${ctx.fontSize * 0.98}px; font-weight: bold; color: #333; line-height: 1.6;">${ctx.renderInline(it.name)}</section>
                ${it.point && html`<section style="margin-top: 2px; font-size: 12px; color: #8c8079; line-height: 1.6;">${ctx.renderInline(it.point)}</section>`}
              </section>
              ${it.price && html`<span style="flex: 0 0 auto; margin-left: 10px; font-size: 15px; font-weight: bold; color: ${c.main}; line-height: 1.6; font-family: ${NUM_FONT};">${money(it.price)}</span>`}
            </section>`,
          )}
        </section>
        ${total !== null && html`<section style="display: flex; align-items: baseline; justify-content: space-between; margin-top: 2px; padding: 10px 0 4px; border-top: 2px dashed ${line};">
          <span style="font-size: 13px; color: #666; line-height: 1.5;">共 ${items.length} 件 · 合计</span>
          <span style="font-size: 20px; font-weight: bold; color: ${c.main}; line-height: 1.5; font-family: ${NUM_FONT};">¥${fmt(total)}</span>
        </section>`}
        <section style="margin-top: 12px; text-align: center; line-height: 0;">${barcode(no)}</section>
        <section style="margin-top: 6px; text-align: center; font-size: 11px; letter-spacing: 2px; color: #a89a8c; line-height: 1.5;">${esc(params.note ?? '理性消费 · 按需下单')}</section>
      </section>`
    },
  },
  {
    id: 'ec-selling-points',
    name: '商品卖点三栏',
    category: 'body',
    tags: ['电商', '简约', '商务'],
    example: ':::ec-selling-points{title="为什么值得入手"}\n🪶｜轻盈保暖｜90% 白鸭绒，整件约 560g\n💧｜小雨不慌｜面料经防泼水处理，通勤更安心\n🧺｜机洗不跑绒｜立体绗线锁绒，洗后依旧蓬松\n:::',
    params: [{ key: 'title', label: '标题', type: 'text', placeholder: '留空则不显示' }, COLOR_PARAM],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      // 每行：图标｜卖点｜说明；只写两段时用序号代替图标
      const items = lines(raw).map((l, i) => {
        const f = fields(l)
        return f.length >= 3 ? { icon: f[0], title: f[1], desc: f.slice(2).join(' ') } : { icon: String(i + 1).padStart(2, '0'), title: f[0], desc: f[1] ?? '' }
      })
      const rows = Array.from({ length: Math.ceil(items.length / 3) }, (_, r) => items.slice(r * 3, r * 3 + 3))
      return html`<section style="margin: 1.5em 0; overflow-wrap: anywhere;">
        ${params.title && html`<section style="display: flex; align-items: center; margin-bottom: 4px;">
          <span style="flex: 1; height: 1px; background: ${c.tint(0.6)};"></span>
          <span style="margin: 0 12px; font-size: ${ctx.fontSize * 1.05}px; font-weight: bold; letter-spacing: 2px; color: ${c.main}; line-height: 1.5;">${esc(params.title)}</span>
          <span style="flex: 1; height: 1px; background: ${c.tint(0.6)};"></span>
        </section>`}
        ${rows.map(
          (row) => html`<section style="display: flex; margin-top: 8px; border-radius: 12px; background: ${c.tint(0.95)};">
            ${row.map(
              (it, j) => html`<section style="flex: 1; min-width: 0; padding: 16px 8px 14px; text-align: center; ${j ? `border-left: 1px dashed ${c.tint(0.65)};` : ''}">
                <span style="display: inline-block; width: 44px; height: 44px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px ${c.tint(0.82)}; color: ${c.main}; font-size: 20px; font-weight: bold; line-height: 44px; font-family: ${NUM_FONT};">${esc(it.icon)}</span>
                <section style="margin-top: 10px; font-size: 14px; font-weight: bold; color: ${c.shade(0.15)}; line-height: 1.5;">${ctx.renderInline(it.title)}</section>
                ${it.desc && html`<section style="margin-top: 4px; font-size: 12px; color: #777; line-height: 1.6;">${ctx.renderInline(it.desc)}</section>`}
              </section>`,
            )}
          </section>`,
        )}
      </section>`
    },
  },
  {
    id: 'ec-faq',
    name: '购买须知 FAQ',
    category: 'qa',
    tags: ['电商', '通用', '简约'],
    example: ':::ec-faq{title="购买须知" note="还有其他问题？欢迎在评论区留言，我们会逐条回复。"}\nQ：什么时候发货？\nA：11 月 11 日付款的订单，将在 48 小时内陆续发出。\nQ：尺码不合适可以换吗？\nA：支持 7 天无理由退换，吊牌完好即可，已附赠运费险。\nQ：优惠可以叠加吗？\nA：跨店满减、店铺券和平台红包可以同时使用，下单页会自动算出优惠后的价格。\n:::',
    params: [
      { key: 'title', label: '标题', type: 'text', placeholder: '购买须知' },
      { key: 'note', label: '底部说明', type: 'text' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      // Q：/问： 开始新问题，A：/答： 开始回答；没写前缀时，以问号结尾的行视为问题，其余行接到上一条回答
      const items: { q: string; a: string[] }[] = []
      for (const l of lines(raw)) {
        const q = l.match(/^(?:Q|问)\s*[:：]\s*(.*)$/i)
        const a = l.match(/^(?:A|答)\s*[:：]\s*(.*)$/i)
        if (q) items.push({ q: q[1], a: [] })
        else if (a) {
          if (!items.length) items.push({ q: '', a: [] })
          items[items.length - 1].a.push(a[1])
        } else if (!items.length || /[？?]$/.test(l)) items.push({ q: l, a: [] })
        else items[items.length - 1].a.push(l)
      }
      return html`<section style="margin: 1.5em 0; padding: 14px 16px; border-radius: 12px; background: ${c.tint(0.96)}; overflow-wrap: anywhere;">
        <section style="display: flex; align-items: center; padding-bottom: 10px; border-bottom: 1px solid ${c.tint(0.8)};">
          <span style="flex-shrink: 0; display: inline-block; width: 4px; height: 16px; margin-right: 8px; border-radius: 2px; background: ${c.main};"></span>
          <span style="flex: 1; min-width: 0; font-size: ${ctx.fontSize * 1.05}px; font-weight: bold; color: #222; line-height: 1.5;">${esc(params.title ?? '购买须知')}</span>
          <span style="flex-shrink: 0; margin-left: 8px; font-size: 12px; color: ${c.accent}; line-height: 1.5;">${items.length} 个常见问题</span>
        </section>
        ${items.map(
          (it, i) => html`<section style="padding: 12px 0; ${i < items.length - 1 ? `border-bottom: 1px dashed ${c.tint(0.75)};` : ''}">
            ${it.q && html`<section style="display: flex; align-items: flex-start;">
              <span style="flex: 0 0 20px; height: 20px; margin: 3px 8px 0 0; border-radius: 4px; background: ${c.main}; color: #fff; font-size: 12px; font-weight: bold; line-height: 20px; text-align: center;">Q</span>
              <section style="flex: 1; min-width: 0; font-size: ${ctx.fontSize * 0.98}px; font-weight: bold; color: #222; line-height: 1.7;">${ctx.renderInline(it.q)}</section>
            </section>`}
            ${it.a.length > 0 && html`<section style="display: flex; align-items: flex-start; margin-top: ${it.q ? 6 : 0}px;">
              <span style="flex: 0 0 20px; height: 20px; margin: 3px 8px 0 0; box-sizing: border-box; border: 1px solid ${c.main}; border-radius: 4px; color: ${c.main}; font-size: 12px; font-weight: bold; line-height: 18px; text-align: center;">A</span>
              <section style="flex: 1; min-width: 0; font-size: ${ctx.fontSize * 0.92}px; color: #666; line-height: 1.75;">${it.a.map((x) => ctx.renderInline(x)).join('<br>')}</section>
            </section>`}
          </section>`,
        )}
        ${params.note && html`<section style="padding-top: 10px; border-top: 1px solid ${c.tint(0.8)}; font-size: 12px; color: #999; line-height: 1.7;">${esc(params.note)}</section>`}
      </section>`
    },
  },
  {
    id: 'ec-order-btn',
    name: '下单引导按钮',
    category: 'guide',
    tags: ['电商', '引导', '简约'],
    example: ':::ec-order-btn{button="立即抢购" badge="好价" sub="点击文末「阅读原文」，直达活动页"}\n👇 库存有限，喜欢就别犹豫啦\n:::',
    params: [
      { key: 'button', label: '按钮文字', type: 'text', placeholder: '立即抢购' },
      { key: 'badge', label: '角标', type: 'text', placeholder: '留空则不显示' },
      { key: 'sub', label: '按钮下方说明', type: 'text', placeholder: '公众号正文不能放外链，写清楚下单入口' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      return html`<section style="margin: 1.8em 0; text-align: center; overflow-wrap: anywhere;">
        ${raw.trim() && html`<section style="margin-bottom: 12px; font-size: 13px; letter-spacing: 1px; color: #888; line-height: 1.6;">${ctx.renderInline(raw.trim())}</section>`}
        <section style="line-height: 1.5;"><span style="display: inline-block; max-width: 100%; padding: 12px 36px; box-sizing: border-box; border-radius: 999px; background: ${c.main}; color: #fff; font-size: 17px; font-weight: bold; letter-spacing: 2px; line-height: 1.5; box-shadow: 0 4px 0 ${c.shade(0.28)}, 0 10px 20px ${c.alpha(0.25)};">${esc(params.button ?? '立即抢购')}<span style="margin-left: 8px; font-weight: normal;">»</span></span>${params.badge && html`<span style="display: inline-block; margin: -12px 0 0 -18px; padding: 1px 7px; border-radius: 10px 10px 10px 2px; background: ${c.gold}; color: ${c.shade(0.35)}; font-size: 11px; font-weight: bold; line-height: 1.6; vertical-align: top;">${esc(params.badge)}</span>`}</section>
        ${params.sub && html`<section style="margin-top: 16px; font-size: 12px; color: ${c.main}; line-height: 1.6;">${esc(params.sub)}</section>`}
      </section>`
    },
  },
  {
    id: 'ec-shop-card',
    name: '店铺 / 小程序引导卡',
    category: 'guide',
    tags: ['电商', '引导', '商务'],
    example: `:::ec-shop-card{name="锦书好物社" sub="小程序商城 · 双十一会场已开启" button="进店逛逛" perks="全场包邮,7 天无理由,运费险"}\n![店铺头像](${SAMPLE_IMG('ec-shop-card-logo')})\n点击公众号菜单栏「好物商城」，或长按识别文末小程序码进入店铺。\n:::`,
    params: [
      { key: 'name', label: '店铺名', type: 'text', placeholder: '我的小店' },
      { key: 'sub', label: '店铺简介', type: 'text' },
      { key: 'button', label: '按钮文字', type: 'text', placeholder: '进店逛逛' },
      { key: 'perks', label: '服务标签（逗号分隔）', type: 'text', placeholder: '全场包邮,7 天无理由' },
      COLOR_PARAM,
    ],
    render: ({ params, raw, ctx }) => {
      const c = palette(params, ctx)
      const { images, text } = extractImages(raw)
      const name = params.name ?? '我的小店'
      const perks = (params.perks ?? '').split(/[,，、|｜]/).map((s) => s.trim()).filter(Boolean)
      const img = images[0]
      const avatar = img
        ? html`<img src="${esc(img.src)}" alt="${esc(img.alt)}" style="flex-shrink: 0; display: block; width: 52px; height: 52px; margin: 0; border: 2px solid ${c.tint(0.8)}; border-radius: 50%; box-sizing: border-box; object-fit: cover;">`
        : html`<span style="flex-shrink: 0; display: inline-block; width: 52px; height: 52px; border-radius: 50%; background: ${c.main}; color: #fff; font-size: 22px; font-weight: bold; line-height: 52px; text-align: center;">${esc(Array.from(name)[0] ?? '店')}</span>`
      return html`<section style="margin: 1.5em 0; padding: 16px; border: 1px solid ${c.tint(0.75)}; border-radius: 14px; background: #fff; box-shadow: 0 4px 14px ${c.alpha(0.08)}; overflow-wrap: anywhere;">
        <section style="display: flex; align-items: center;">
          ${avatar}
          <section style="flex: 1; min-width: 0; margin-left: 12px;">
            <section style="font-size: ${ctx.fontSize * 1.05}px; font-weight: bold; color: #222; line-height: 1.5;">${esc(name)}</section>
            ${params.sub && html`<section style="margin-top: 2px; font-size: 12px; color: #999; line-height: 1.5;">${esc(params.sub)}</section>`}
          </section>
          <span style="flex-shrink: 0; margin-left: 10px; padding: 5px 14px; border-radius: 999px; background: ${c.main}; color: #fff; font-size: 13px; font-weight: bold; line-height: 1.6; white-space: nowrap;">${esc(params.button ?? '进店逛逛')}</span>
        </section>
        ${perks.length > 0 && html`<section style="margin-top: 12px; line-height: 1.5;">${perks.map((p) => html`<span style="display: inline-block; margin: 0 6px 6px 0; padding: 1px 8px; border-radius: 4px; background: ${c.tint(0.92)}; color: ${c.shade(0.1)}; font-size: 12px; line-height: 1.6;">✓ ${esc(p)}</span>`)}</section>`}
        ${text && html`<section style="margin-top: ${perks.length ? 6 : 14}px; padding: 10px 12px; border-radius: 8px; background: ${c.tint(0.96)}; font-size: ${ctx.fontSize * 0.9}px; color: #666; line-height: 1.75;">${compact(ctx.render(text), 'margin: 0;')}</section>`}
      </section>`
    },
  },
]

export default blocks
