/** 颜色工具：所有输出都是字面颜色值，因为公众号不支持 CSS 变量 */

export function parseHex(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0]
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

const toHex = (rgb: number[]) =>
  '#' + rgb.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('')

/** 透明度：alpha('#ff0000', 0.1) => rgba(255,0,0,0.1) */
export function alpha(hex: string, a: number): string {
  const [r, g, b] = parseHex(hex)
  return `rgba(${r},${g},${b},${a})`
}

/** 向白色混合：t=0 原色，t=1 白色 */
export function tint(hex: string, t: number): string {
  return toHex(parseHex(hex).map((c) => c + (255 - c) * t))
}

/** 向黑色混合：t=0 原色，t=1 黑色 */
export function shade(hex: string, t: number): string {
  return toHex(parseHex(hex).map((c) => c * (1 - t)))
}

export function isValidHex(hex: string): boolean {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim())
}

/** 两色混合：t=0 为 a，t=1 为 b */
export function mix(a: string, b: string, t: number): string {
  const ca = parseHex(a)
  const cb = parseHex(b)
  return toHex(ca.map((c, i) => c + (cb[i] - c) * t))
}

/** WCAG 相对亮度（0 黑 ~ 1 白） */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 对比度（1 ~ 21） */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** 黑白里与底色对比度更高的那个 */
const farthest = (bg: string) => (contrast(bg, '#000000') >= contrast(bg, '#ffffff') ? '#000000' : '#ffffff')

/**
 * 保证前景色在底色上至少有 min 的对比度：不够时逐步向 toward 混合。
 * toward 默认取黑白里与底色对比度更高的那个；浅色字希望保持浅色时可以传白色。
 */
export function legible(fg: string, bg: string, min = 3, toward = farthest(bg)): string {
  if (contrast(fg, bg) >= min) return fg
  for (let t = 0.1; t < 1; t += 0.1) {
    const c = mix(fg, toward, t)
    if (contrast(c, bg) >= min) return c
  }
  return toward
}

/** 十六进制 → HSL（h 0~360，s / l 0~1） */
export function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = parseHex(hex).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

/** HSL → 十六进制 */
export function fromHsl(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return toHex([f(0), f(8), f(4)].map((v) => v * 255))
}

export interface ColorKit {
  /** 主色 */
  main: string
  alpha: (a: number) => string
  tint: (t: number) => string
  shade: (t: number) => string
}

export function colorKit(hex: string): ColorKit {
  return {
    main: hex,
    alpha: (a) => alpha(hex, a),
    tint: (t) => tint(hex, t),
    shade: (t) => shade(hex, t),
  }
}

/**
 * 主题 CSS 占位符：
 *   {{primary}}        主色
 *   {{primary/0.1}}    主色 10% 透明度
 *   {{primary~0.9}}    主色向白色混合 90%
 *   {{primary^0.2}}    主色向黑色混合 20%
 *   {{fs}}             基础字号（px）
 *   {{fs*1.2}}         基础字号 × 1.2（px）
 */
export function fillPlaceholders(css: string, vars: { primary: string; fontSize: number }): string {
  return css.replace(/\{\{\s*(primary|fs)\s*(?:([*/~^])\s*([\d.]+))?\s*\}\}/g, (_, name, op, num) => {
    const n = num === undefined ? undefined : parseFloat(num)
    if (name === 'fs') {
      const v = op === '*' && n !== undefined ? vars.fontSize * n : vars.fontSize
      return `${Math.round(v * 10) / 10}px`
    }
    if (n === undefined) return vars.primary
    if (op === '/') return alpha(vars.primary, n)
    if (op === '~') return tint(vars.primary, n)
    if (op === '^') return shade(vars.primary, n)
    return vars.primary
  })
}
