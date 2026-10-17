import type { CoverFont } from './types'

/** 封面绘制用到的 canvas 小工具：字体、圆角矩形、可复现的随机数等 */

/** 只用系统字体：不加载外部字体，导出时也就不会因为跨域资源污染 canvas */
export const FONT_STACK: Record<CoverFont, string> = {
  sans: `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "WenQuanYi Micro Hei", sans-serif`,
  serif: `"Songti SC", "STSong", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "SimSun", serif`,
  mono: `"SF Mono", Menlo, Consolas, "Liberation Mono", "PingFang SC", "Microsoft YaHei", monospace`,
}

export const fontCss = (font: CoverFont, weight: number, size: number) => `${weight} ${size}px ${FONT_STACK[font]}`

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** 圆角矩形路径（不依赖 ctx.roundRect，老浏览器也能用） */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.arcTo(x + w, y, x + w, y + rr, rr)
  ctx.lineTo(x + w, y + h - rr)
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr)
  ctx.lineTo(x + rr, y + h)
  ctx.arcTo(x, y + h, x, y + h - rr, rr)
  ctx.lineTo(x, y + rr)
  ctx.arcTo(x, y, x + rr, y, rr)
  ctx.closePath()
}

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
}

/** 字符串 → 32 位种子 */
export function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** 可复现的伪随机数（mulberry32）：同一个种子每次画出来的装饰都一样 */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const inside = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h

export const grow = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + d * 2, h: r.h + d * 2 })

/** 在画布上随机取一个不落在 avoid 区域里的点，取不到返回 null */
export function freeSpot(rand: () => number, w: number, h: number, avoid: Rect[], tries = 12): [number, number] | null {
  for (let i = 0; i < tries; i++) {
    const x = rand() * w
    const y = rand() * h
    if (!avoid.some((r) => inside(r, x, y))) return [x, y]
  }
  return null
}
