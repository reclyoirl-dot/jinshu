import { alpha, contrast, fromHsl, legible, mix, shade, tint, toHsl } from '../color'
import { circle, fontCss, freeSpot, grow, roundRect, type Rect } from './paint'
import type { BadgeSlot, CoverLayout, PaintEnv, TextStyle } from './types'

/**
 * 封面版式。坐标都是导出尺寸下的像素：头条封面 900×383，分享小图 500×500。
 * 每套版式 = 配色规则（从主色推导）+ 两个尺寸的文字区域 + 背景装饰的画法。
 */

/* ---------- 共用的文字规则 ---------- */

const TITLE_COVER: TextStyle = { font: 'sans', weight: 800, maxSize: 64, minSize: 34, maxLines: 3, lineHeight: 1.28 }
const SUB_COVER: TextStyle = { font: 'sans', weight: 400, maxSize: 26, minSize: 20, maxLines: 2, lineHeight: 1.45 }
const TITLE_SQUARE: TextStyle = { font: 'sans', weight: 800, maxSize: 76, minSize: 38, maxLines: 4, lineHeight: 1.24 }
const SUB_SQUARE: TextStyle = { font: 'sans', weight: 400, maxSize: 24, minSize: 18, maxLines: 2, lineHeight: 1.45 }

const badgeAt = (x: number, y: number, extra: Partial<BadgeSlot> = {}): BadgeSlot => ({
  font: 'sans',
  weight: 700,
  maxSize: 20,
  minSize: 14,
  maxLines: 1,
  lineHeight: 1.2,
  padX: 14,
  padY: 7,
  maxWidth: 260,
  x,
  y,
  anchor: 'left',
  vanchor: 'top',
  ...extra,
})

/** 主色上的文字：白字够清楚（≥ 3:1，大字号标准）就用白字，彩色底配白字更醒目；否则用深色字 */
export const inkOn = (bg: string) => (contrast(bg, '#ffffff') >= 3 ? '#ffffff' : '#1f2329')

/** 标题里第一个「有分量」的字（跳过标点和空白），用作大字装饰 */
export function leadChar(title: string): string {
  return Array.from(title).find((ch) => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(ch)) ?? ''
}

/* ---------- 1. 留白（通用） ---------- */

const minimal: CoverLayout = {
  id: 'minimal',
  name: '留白',
  tag: '通用',
  description: '白底大字，一道色条点题，适合大多数文章',
  palette: (p) => ({
    bg: '#ffffff',
    title: '#1f2329',
    subtitle: '#5c6370',
    accent: p,
    badgeBg: p,
    badgeText: inkOn(p),
    behind: [tint(p, 0.88)],
  }),
  frames: {
    cover: {
      box: { x: 64, y: 112, w: 560, h: 228 },
      align: 'left',
      valign: 'middle',
      gap: 16,
      title: TITLE_COVER,
      subtitle: SUB_COVER,
      badge: badgeAt(64, 46),
    },
    square: {
      box: { x: 48, y: 136, w: 404, h: 316 },
      align: 'left',
      valign: 'bottom',
      gap: 14,
      title: TITLE_SQUARE,
      subtitle: SUB_SQUARE,
      badge: badgeAt(48, 48),
    },
  },
  background({ ctx, w, h, size, pal, primary }) {
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    const cover = size === 'cover'
    ctx.fillStyle = tint(primary, 0.88)
    circle(ctx, cover ? w - 120 : w - 50, cover ? 60 : 70, cover ? 240 : 200)
    ctx.fill()
    ctx.strokeStyle = alpha(primary, 0.5)
    ctx.lineWidth = 2
    circle(ctx, cover ? w - 250 : w - 130, cover ? h - 34 : 40, cover ? 62 : 44)
    ctx.stroke()
    if (cover) {
      ctx.fillStyle = alpha(primary, 0.4)
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 5; c++) {
          circle(ctx, w - 132 + c * 16, h - 66 + r * 16, 2.2)
          ctx.fill()
        }
    }
  },
  decorate({ ctx, primary }, { title }) {
    if (!title) return
    ctx.fillStyle = primary
    roundRect(ctx, title.rect.x, title.rect.y - 20, 44, 6, 3)
    ctx.fill()
  },
}

/* ---------- 2. 撞色（通用） ---------- */

/** 撞色版式的配色：文字取黑白里对比度更高的那个，斜切色块往远离文字的方向偏 */
function blockColors(p: string) {
  const ink = inkOn(p)
  const away = ink === '#ffffff' ? shade(p, 0.14) : tint(p, 0.3)
  return { ink, away }
}

const block: CoverLayout = {
  id: 'block',
  name: '撞色',
  tag: '通用',
  description: '主色铺满、斜切色块，信息流里最抢眼',
  palette: (p) => {
    const { ink, away } = blockColors(p)
    return {
      bg: p,
      title: ink,
      subtitle: legible(mix(ink, p, 0.15), p, 3, ink),
      accent: ink,
      badgeBg: ink,
      badgeText: legible(p, ink, 3),
      behind: [away],
    }
  },
  frames: {
    cover: {
      box: { x: 60, y: 104, w: 520, h: 236 },
      align: 'left',
      valign: 'middle',
      gap: 30,
      title: { ...TITLE_COVER, weight: 900, maxSize: 66 },
      subtitle: SUB_COVER,
      badge: badgeAt(60, 50),
    },
    square: {
      box: { x: 44, y: 116, w: 412, h: 330 },
      align: 'left',
      valign: 'middle',
      gap: 28,
      title: { ...TITLE_SQUARE, weight: 900 },
      subtitle: SUB_SQUARE,
      badge: badgeAt(44, 44),
    },
  },
  background({ ctx, w, h, size, primary }) {
    const { ink, away } = blockColors(primary)
    const cover = size === 'cover'
    ctx.fillStyle = primary
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = away
    ctx.beginPath()
    if (cover) {
      ctx.moveTo(w * 0.6, 0)
      ctx.lineTo(w, 0)
      ctx.lineTo(w, h)
      ctx.lineTo(w * 0.46, h)
    } else {
      ctx.moveTo(w, h * 0.36)
      ctx.lineTo(w, h)
      ctx.lineTo(w * 0.28, h)
    }
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = alpha(ink, 0.16)
    ctx.lineWidth = 22
    circle(ctx, cover ? w - 70 : w - 40, cover ? h + 20 : h - 30, cover ? 150 : 120)
    ctx.stroke()
    // 右上角的斜线组
    ctx.strokeStyle = alpha(ink, 0.35)
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    const sx = cover ? w - 150 : w - 136
    const sy = cover ? 44 : 46
    for (let i = 0; i < 7; i++) {
      ctx.beginPath()
      ctx.moveTo(sx + i * 13, sy + 24)
      ctx.lineTo(sx + i * 13 + 18, sy)
      ctx.stroke()
    }
  },
  decorate({ ctx, pal }, { title }) {
    if (!title) return
    ctx.fillStyle = pal.title
    ctx.fillRect(title.rect.x, title.rect.y + title.rect.h + 6, 56, 6)
  },
}

/* ---------- 3. 光栅（科技） ---------- */

/** 科技版式的发光色：提高饱和度、把亮度压到适合深色底的区间；灰色主色保持灰色 */
function techAccent(p: string) {
  const [h, s, l] = toHsl(p)
  return fromHsl(h, s < 0.08 ? s : Math.max(s, 0.65), Math.min(0.66, Math.max(0.56, l)))
}

const NIGHT = '#060a16'

/** 电路走线：从区域右侧进入，走一段、拐 45°、再走一段，末端是发光节点 */
function circuit(env: PaintEnv, area: Rect, count: number) {
  const { ctx, rand, pal } = env
  for (let i = 0; i < count; i++) {
    const y0 = area.y + rand() * area.h
    const x1 = area.x + area.w - 16 - rand() * 60
    const d = (14 + rand() * 28) * (rand() < 0.5 ? -1 : 1)
    const y2 = Math.max(area.y, Math.min(area.y + area.h, y0 + d))
    const x2 = x1 - Math.abs(y2 - y0)
    const x3 = Math.max(area.x, x2 - 24 - rand() * area.w * 0.45)
    ctx.strokeStyle = alpha(pal.accent, 0.5)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(area.x + area.w + 10, y0)
    ctx.lineTo(x1, y0)
    ctx.lineTo(x2, y2)
    ctx.lineTo(x3, y2)
    ctx.stroke()
    ctx.save()
    ctx.shadowColor = pal.accent
    ctx.shadowBlur = 10
    ctx.fillStyle = pal.accent
    circle(ctx, x3, y2, 3.5)
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = alpha(pal.accent, 0.35)
    ctx.lineWidth = 1
    circle(ctx, x3, y2, 7.5)
    ctx.stroke()
  }
}

const tech: CoverLayout = {
  id: 'tech',
  name: '光栅',
  tag: '科技',
  description: '深色网格、发光电路，适合科技、产品、开发者内容',
  palette: (p) => {
    const accent = techAccent(p)
    const bg = mix(accent, NIGHT, 0.88)
    const badgeBg = mix(accent, bg, 0.85)
    return {
      bg,
      title: '#f5f8ff',
      subtitle: legible(mix(accent, '#ffffff', 0.45), bg, 4.5),
      accent,
      badgeBg,
      badgeText: legible(accent, badgeBg, 3),
      behind: [mix(accent, NIGHT, 0.82)],
    }
  },
  frames: {
    cover: {
      box: { x: 88, y: 106, w: 500, h: 230 },
      align: 'left',
      valign: 'middle',
      gap: 18,
      title: { ...TITLE_COVER, weight: 700, maxSize: 60 },
      subtitle: SUB_COVER,
      badge: badgeAt(88, 46, { font: 'mono', weight: 600, maxSize: 18 }),
    },
    square: {
      box: { x: 72, y: 150, w: 384, h: 300 },
      align: 'left',
      valign: 'bottom',
      gap: 16,
      title: { ...TITLE_SQUARE, weight: 700, maxSize: 70 },
      subtitle: SUB_SQUARE,
      badge: badgeAt(48, 48, { font: 'mono', weight: 600, maxSize: 18 }),
    },
  },
  background(env) {
    const { ctx, w, h, size, pal } = env
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, mix(pal.accent, NIGHT, 0.82))
    g.addColorStop(1, mix(pal.accent, NIGHT, 0.94))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // 网格
    ctx.strokeStyle = alpha(pal.accent, 0.08)
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 28; x < w; x += 28) {
      ctx.moveTo(x + 0.5, 0)
      ctx.lineTo(x + 0.5, h)
    }
    for (let y = 28; y < h; y += 28) {
      ctx.moveTo(0, y + 0.5)
      ctx.lineTo(w, y + 0.5)
    }
    ctx.stroke()
    // 右上角的光晕
    const cover = size === 'cover'
    const gx = cover ? w * 0.82 : w * 0.78
    const gy = cover ? h * 0.32 : h * 0.18
    const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, cover ? 280 : 240)
    glow.addColorStop(0, alpha(pal.accent, 0.3))
    glow.addColorStop(1, alpha(pal.accent, 0))
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    circuit(env, cover ? { x: 620, y: 30, w: 280, h: 323 } : { x: 230, y: 30, w: 270, h: 100 }, cover ? 8 : 5)
  },
  decorate({ ctx, pal }, { title }) {
    if (!title) return
    ctx.shadowColor = pal.accent
    ctx.shadowBlur = 14
    ctx.fillStyle = pal.accent
    const inset = title.size * 0.18
    ctx.fillRect(title.rect.x - 24, title.rect.y + inset, 4, title.rect.h - inset * 2)
  },
  badge({ ctx, pal }, { x, y, w, h }) {
    ctx.fillStyle = pal.badgeBg
    roundRect(ctx, x, y, w, h, 4)
    ctx.fill()
    // 四角取景框
    const k = 8
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = 2
    ctx.beginPath()
    for (const [cx, cy, dx, dy] of [
      [x, y, 1, 1],
      [x + w, y, -1, 1],
      [x, y + h, 1, -1],
      [x + w, y + h, -1, -1],
    ]) {
      ctx.moveTo(cx, cy + dy * k)
      ctx.lineTo(cx, cy)
      ctx.lineTo(cx + dx * k, cy)
    }
    ctx.stroke()
  },
}

/* ---------- 4. 书笺（文艺） ---------- */

function sealColor(p: string, paper: string) {
  const [h, s, l] = toHsl(p)
  return legible(fromHsl(h, Math.max(s, 0.42), Math.min(0.46, Math.max(0.34, l))), paper, 4)
}

const literary: CoverLayout = {
  id: 'literary',
  name: '书笺',
  tag: '文艺',
  description: '纸色底、双线框、印章角标，适合随笔、书评、诗词',
  palette: (p) => {
    const paper = mix(p, '#f7f1e6', 0.92)
    const ink = legible(mix(p, '#2a211c', 0.84), paper, 7)
    return {
      bg: paper,
      title: ink,
      subtitle: legible(mix(ink, paper, 0.32), paper, 4.5),
      accent: mix(p, '#a8957f', 0.65),
      badgeBg: sealColor(p, paper),
      badgeText: paper,
      behind: [mix(paper, p, 0.08)],
    }
  },
  frames: {
    cover: {
      box: { x: 120, y: 60, w: 660, h: 262 },
      align: 'center',
      valign: 'middle',
      gap: 22,
      title: { font: 'serif', weight: 700, maxSize: 58, minSize: 32, maxLines: 2, lineHeight: 1.36, tracking: 0.06 },
      subtitle: { font: 'serif', weight: 400, maxSize: 22, minSize: 17, maxLines: 1, lineHeight: 1.5, tracking: 0.12, maxWidth: 540 },
      badge: badgeAt(900 - 44, 383 - 44, {
        font: 'serif',
        maxSize: 22,
        minSize: 13,
        maxLines: 2,
        lineHeight: 1.12,
        padX: 9,
        padY: 9,
        maxWidth: 66,
        anchor: 'right',
        vanchor: 'bottom',
        square: true,
      }),
    },
    square: {
      box: { x: 56, y: 70, w: 388, h: 330 },
      align: 'center',
      valign: 'middle',
      gap: 20,
      title: { font: 'serif', weight: 700, maxSize: 64, minSize: 34, maxLines: 4, lineHeight: 1.34, tracking: 0.06 },
      subtitle: { font: 'serif', weight: 400, maxSize: 20, minSize: 16, maxLines: 2, lineHeight: 1.5, tracking: 0.1, maxWidth: 320 },
      badge: badgeAt(500 - 40, 500 - 40, {
        font: 'serif',
        maxSize: 22,
        minSize: 13,
        maxLines: 2,
        lineHeight: 1.12,
        padX: 9,
        padY: 9,
        maxWidth: 66,
        anchor: 'right',
        vanchor: 'bottom',
        square: true,
      }),
    },
  },
  background({ ctx, w, h, size, pal, primary, rand }) {
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    // 一轮淡月
    ctx.fillStyle = alpha(primary, 0.07)
    circle(ctx, size === 'cover' ? w * 0.76 : w * 0.7, size === 'cover' ? h * 0.4 : h * 0.32, size === 'cover' ? 120 : 110)
    ctx.fill()
    // 纸纹
    ctx.strokeStyle = alpha(pal.title, 0.04)
    ctx.lineWidth = 1
    for (let i = 0; i < 180; i++) {
      const x = rand() * w
      const y = rand() * h
      const a = rand() * Math.PI
      const len = 4 + rand() * 10
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
      ctx.stroke()
    }
    // 双线框
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = 1.2
    ctx.strokeRect(18.5, 18.5, w - 37, h - 37)
    ctx.lineWidth = 0.6
    ctx.strokeRect(24.5, 24.5, w - 49, h - 49)
    // 上下框线正中的菱形
    for (const y of [18.5, h - 18.5]) {
      ctx.fillStyle = pal.bg
      ctx.fillRect(w / 2 - 14, y - 3, 28, 6)
      ctx.save()
      ctx.translate(w / 2, y)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = pal.accent
      ctx.fillRect(-4, -4, 8, 8)
      ctx.restore()
    }
  },
  decorate({ ctx, pal }, { subtitle }) {
    // 两侧短线只配单行副标题
    if (subtitle?.lines.length !== 1) return
    const y = subtitle.rect.y + subtitle.rect.h / 2
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(subtitle.rect.x - 42, y)
    ctx.lineTo(subtitle.rect.x - 14, y)
    ctx.moveTo(subtitle.rect.x + subtitle.rect.w + 14, y)
    ctx.lineTo(subtitle.rect.x + subtitle.rect.w + 42, y)
    ctx.stroke()
  },
  badge({ ctx, pal }, { x, y, w, h }) {
    ctx.fillStyle = pal.badgeBg
    roundRect(ctx, x, y, w, h, 5)
    ctx.fill()
    ctx.strokeStyle = alpha(pal.badgeText, 0.7)
    ctx.lineWidth = 1.2
    roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 3)
    ctx.stroke()
  },
}

/* ---------- 5. 题字（资讯） ---------- */

const bigChar: CoverLayout = {
  id: 'big-char',
  name: '题字',
  tag: '资讯',
  description: '标题首字放大做底纹，适合资讯、专栏、系列文章',
  palette: (p) => {
    const bg = tint(p, 0.9)
    const accent = tint(p, 0.7)
    return {
      bg,
      title: legible(mix(p, '#121419', 0.72), accent, 4.5),
      subtitle: legible(mix(p, '#3b4048', 0.6), accent, 3),
      accent,
      badgeBg: p,
      badgeText: inkOn(p),
      behind: [accent],
    }
  },
  frames: {
    cover: {
      box: { x: 64, y: 102, w: 540, h: 238 },
      align: 'left',
      valign: 'middle',
      gap: 28,
      title: { ...TITLE_COVER, weight: 900, maxSize: 62 },
      subtitle: SUB_COVER,
      badge: badgeAt(64, 46),
    },
    square: {
      box: { x: 48, y: 112, w: 404, h: 300 },
      align: 'left',
      valign: 'top',
      gap: 24,
      title: { ...TITLE_SQUARE, weight: 900, maxSize: 72 },
      subtitle: SUB_SQUARE,
      badge: badgeAt(48, 48),
    },
  },
  background({ ctx, w, h, size, pal, primary, text }) {
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    const ch = leadChar(text.title)
    if (ch) {
      const cover = size === 'cover'
      ctx.font = fontCss('sans', 900, cover ? 430 : 400)
      ctx.fillStyle = pal.accent
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      ctx.fillText(ch, cover ? w + 24 : w + 30, cover ? h * 0.56 : h * 0.68)
    }
    ctx.fillStyle = primary
    ctx.fillRect(0, 0, 12, h)
  },
  decorate({ ctx, primary, frame }, { title, subtitle }) {
    if (!title || !subtitle) return
    ctx.fillStyle = primary
    ctx.fillRect(title.rect.x, title.rect.y + title.rect.h + frame.gap / 2 - 1.5, 48, 3)
  },
  badge({ ctx, pal }, { x, y, w, h }) {
    ctx.fillStyle = pal.badgeBg
    roundRect(ctx, x, y, w, h, 3)
    ctx.fill()
  },
}

/* ---------- 6. 狂欢（双十一） ---------- */

export const ELEVEN_RED = '#e8402f'
const ELEVEN_ORANGE = '#ff8a1f'
const ELEVEN_GOLD = '#ffd36a'

/** 与电商素材包一致：默认红 / 橙 / 金；换了主色则橙色取主色浅一档、金色取主色的浅色 */
function elevenColors(p: string) {
  const preset = p.toLowerCase() === ELEVEN_RED
  return {
    accent: preset ? ELEVEN_ORANGE : tint(p, 0.25),
    gold: preset ? ELEVEN_GOLD : tint(p, 0.78),
  }
}

/** 四角星 */
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.closePath()
  ctx.fill()
}

const doubleEleven: CoverLayout = {
  id: 'double-eleven',
  name: '狂欢',
  tag: '双十一',
  description: '红橙渐变、放射光芒和金色价签，双十一、大促专用',
  defaultColor: ELEVEN_RED,
  palette: (p) => {
    const { accent, gold } = elevenColors(p)
    // 放射光芒叠在主色上，比主色略亮
    const ray = mix(p, '#ffffff', 0.08)
    const title = inkOn(p)
    return {
      bg: p,
      title,
      // 金色副标题不够清楚时往标题色（通常是白色）靠，变成浅金色
      subtitle: [p, ray].reduce((c, under) => legible(c, under, 3, title), gold),
      accent,
      badgeBg: gold,
      badgeText: legible(shade(p, 0.2), gold, 3.5),
      behind: [ray],
    }
  },
  frames: {
    cover: {
      box: { x: 60, y: 104, w: 520, h: 226 },
      align: 'left',
      valign: 'middle',
      gap: 16,
      title: { ...TITLE_COVER, weight: 900, maxSize: 68, lineHeight: 1.24 },
      subtitle: { ...SUB_COVER, weight: 600 },
      badge: badgeAt(60, 48, { padX: 18 }),
    },
    square: {
      box: { x: 44, y: 268, w: 412, h: 188 },
      align: 'left',
      valign: 'bottom',
      gap: 12,
      title: { ...TITLE_SQUARE, weight: 900, maxSize: 62, maxLines: 3, lineHeight: 1.22 },
      subtitle: { ...SUB_SQUARE, weight: 600, maxSize: 22, maxLines: 1 },
      badge: badgeAt(44, 44, { padX: 18 }),
    },
  },
  background({ ctx, w, h, size, primary, frame, rand }) {
    const { accent, gold } = elevenColors(primary)
    const cover = size === 'cover'
    const g = cover ? ctx.createLinearGradient(0, 0, w, h * 0.6) : ctx.createLinearGradient(0, h, w, 0)
    g.addColorStop(0, primary)
    g.addColorStop(0.5, primary)
    g.addColorStop(1, accent)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // 放射光芒
    const cx = cover ? w * 0.8 : w * 0.75
    const cy = cover ? h * 0.55 : h * 0.28
    const R = Math.hypot(w, h)
    const n = 24
    ctx.fillStyle = alpha('#ffffff', 0.07)
    for (let i = 0; i < n; i += 2) {
      const a0 = (i / n) * Math.PI * 2
      const a1 = ((i + 1) / n) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R)
      ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R)
      ctx.closePath()
      ctx.fill()
    }
    // 叠放的「11 / 11」空心大字
    const fs = cover ? 150 : 118
    ctx.font = fontCss('sans', 900, fs)
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 2.5
    ctx.lineJoin = 'round'
    const rx = cover ? w - 48 : w - 40
    for (const ry of cover ? [h * 0.33, h * 0.73] : [96, 200]) {
      ctx.fillStyle = alpha(gold, 0.16)
      ctx.fillText('11', rx, ry)
      ctx.strokeStyle = alpha(gold, 0.85)
      ctx.strokeText('11', rx, ry)
    }
    // 彩纸：避开文字区域和角标
    const avoid = [grow(frame.box, 14), { x: 0, y: 0, w: 260, h: 110 }]
    for (let i = 0; i < 28; i++) {
      const spot = freeSpot(rand, w, h - 30, avoid)
      const kind = rand()
      const rot = rand() * Math.PI
      if (!spot) continue
      const [x, y] = spot
      if (kind < 0.4) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(rot)
        ctx.fillStyle = gold
        ctx.fillRect(-2.5, -5.5, 5, 11)
        ctx.restore()
      } else if (kind < 0.7) {
        ctx.fillStyle = alpha('#ffffff', 0.7)
        circle(ctx, x, y, 2.5 + rand() * 1.5)
        ctx.fill()
      } else {
        ctx.fillStyle = gold
        sparkle(ctx, x, y, 5 + rand() * 4)
      }
    }
    // 底部金边与票根孔
    ctx.fillStyle = gold
    ctx.fillRect(0, h - 8, w, 8)
    ctx.fillStyle = alpha(gold, 0.7)
    for (let x = 10; x < w; x += 16) {
      circle(ctx, x, h - 20, 2.2)
      ctx.fill()
    }
  },
  titleEffect({ ctx, pal, primary, size }) {
    if (pal.title !== '#ffffff') return
    ctx.shadowColor = alpha(shade(primary, 0.45), 0.9)
    ctx.shadowOffsetY = size === 'cover' ? 4 : 3
    ctx.shadowBlur = 0
  },
  badge({ ctx, pal, primary }, { x, y, w, h }) {
    // 价签：左侧尖角 + 穿绳孔
    const n = Math.min(12, h / 2)
    const r = 4
    ctx.fillStyle = pal.badgeBg
    ctx.beginPath()
    ctx.moveTo(x + n, y)
    ctx.lineTo(x + w - r, y)
    ctx.arcTo(x + w, y, x + w, y + r, r)
    ctx.lineTo(x + w, y + h - r)
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
    ctx.lineTo(x + n, y + h)
    ctx.lineTo(x, y + h / 2)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = primary
    circle(ctx, x + n * 0.85, y + h / 2, 3)
    ctx.fill()
  },
}

/* ---------- 注册表 ---------- */

export const coverLayouts: CoverLayout[] = [minimal, block, tech, literary, bigChar, doubleEleven]

export const DEFAULT_COVER_LAYOUT = 'minimal'

export function getCoverLayout(id: string): CoverLayout {
  return coverLayouts.find((l) => l.id === id) ?? coverLayouts[0]
}

/** 封面主色：用户自选 > 版式自带（如双十一红）> 文章主色 */
export function coverColor(layout: CoverLayout, custom: string | null, articlePrimary: string): string {
  return custom ?? layout.defaultColor ?? articlePrimary
}
