import { fontCss, hashSeed, roundRect, seeded, type Rect } from './paint'
import { fitText, plainText, textWidth, type FitResult, type Measure } from './text'
import {
  COVER_SIZES,
  type CoverFrame,
  type CoverLayout,
  type CoverSizeId,
  type CoverText,
  type PaintEnv,
  type PlacedCover,
  type PlacedText,
  type TextStyle,
} from './types'

/** 按字体规则取测量函数（返回 1px 字号下的宽度） */
export type MeasureFor = (style: TextStyle) => Measure

/** 清理用户输入：去掉 Markdown 标记；角标只保留一行 */
export function cleanCoverText(text: CoverText): CoverText {
  return {
    title: plainText(text.title),
    subtitle: plainText(text.subtitle),
    badge: plainText(text.badge).replace(/\n/g, ' '),
  }
}

/**
 * 计算主标题、副标题、角标的位置和字号（纯计算，不画）。
 * 主副标题作为一组在 frame.box 里对齐：先排副标题，剩下的高度都给主标题自动缩字号。
 */
export function layoutCover(frame: CoverFrame, input: CoverText, measureFor: MeasureFor): PlacedCover {
  const text = cleanCoverText(input)
  const { box } = frame
  const lineWidth = (style: TextStyle, area: number) => Math.min(area, style.maxWidth ?? Infinity)
  const fit = (s: string, style: TextStyle, maxWidth: number, maxHeight: number) =>
    fitText(s, measureFor(style), {
      maxWidth,
      maxHeight,
      maxLines: style.maxLines,
      maxSize: style.maxSize,
      minSize: style.minSize,
      lineHeight: style.lineHeight,
      tracking: style.tracking,
    })

  const sub = frame.subtitle && text.subtitle ? fit(text.subtitle, frame.subtitle, lineWidth(frame.subtitle, box.w), box.h * 0.4) : null
  const subSpace = sub ? sub.height + frame.gap : 0
  const title = text.title ? fit(text.title, frame.title, lineWidth(frame.title, box.w), box.h - subSpace) : null

  const total = (title?.height ?? 0) + (title && sub ? frame.gap : 0) + (sub?.height ?? 0)
  const top =
    frame.valign === 'top' ? box.y : frame.valign === 'bottom' ? box.y + box.h - total : box.y + (box.h - total) / 2

  const place = (f: FitResult, style: TextStyle, y: number): PlacedText => {
    const w = lineWidth(style, box.w)
    const center = frame.align === 'center'
    return {
      ...f,
      style,
      align: frame.align,
      area: { x: center ? box.x + (box.w - w) / 2 : box.x, y, w, h: f.height },
      rect: { x: center ? box.x + (box.w - f.width) / 2 : box.x, y, w: f.width, h: f.height },
    }
  }

  let badge: PlacedCover['badge'] = null
  const slot = frame.badge
  if (slot && text.badge) {
    const f = fit(text.badge, slot, slot.maxWidth - slot.padX * 2, slot.maxLines * slot.maxSize * slot.lineHeight)
    let bw = f.width + slot.padX * 2
    let bh = f.height + slot.padY * 2
    if (slot.square) bw = bh = Math.max(bw, bh)
    const bx = slot.anchor === 'left' ? slot.x : slot.x - bw
    const by = slot.vanchor === 'top' ? slot.y : slot.y - bh
    const ty = by + (bh - f.height) / 2
    badge = {
      ...f,
      style: slot,
      align: 'center',
      area: { x: bx, y: ty, w: bw, h: f.height },
      rect: { x: bx + (bw - f.width) / 2, y: ty, w: f.width, h: f.height },
      box: { x: bx, y: by, w: bw, h: bh },
    }
  }

  return {
    title: title ? place(title, frame.title, top) : null,
    subtitle: sub ? place(sub, frame.subtitle!, top + (title ? title.height + frame.gap : 0)) : null,
    badge,
  }
}

/* ---------- canvas 绘制 ---------- */

const measureCache = new Map<string, number>()

/** 用 canvas 测量文字宽度；有字间距时按单字累加，和逐字绘制保持一致 */
export function canvasMeasure(ctx: CanvasRenderingContext2D): MeasureFor {
  return (style) => {
    const font = fontCss(style.font, style.weight, 100)
    const one = (s: string) => {
      const key = `${font}|${s}`
      let v = measureCache.get(key)
      if (v === undefined) {
        ctx.font = font
        v = ctx.measureText(s).width / 100
        if (measureCache.size > 8000) measureCache.clear()
        measureCache.set(key, v)
      }
      return v
    }
    return style.tracking ? (s) => Array.from(s).reduce((n, ch) => n + one(ch), 0) : one
  }
}

/** 全角开括号的字形在字框右半边，放在行首会像缩进了半个字，绘制时向左悬挂 */
const HANGING_OPEN = /^[《「『（【〔〈]/u

/** 按排版结果逐行绘制；textBaseline 用 middle，行的中线落在行框正中 */
export function drawPlaced(ctx: CanvasRenderingContext2D, p: PlacedText, color: string, measure: Measure) {
  const { style, size } = p
  const tracking = (style.tracking ?? 0) * size
  ctx.font = fontCss(style.font, style.weight, size)
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  p.lines.forEach((line, i) => {
    const lw = textWidth(measure, line, size, style.tracking)
    const hang = HANGING_OPEN.test(line) ? size * (p.align === 'center' ? 0.2 : 0.4) : 0
    let x = (p.align === 'center' ? p.area.x + (p.area.w - lw) / 2 : p.area.x) - hang
    const y = p.area.y + (i + 0.5) * size * style.lineHeight
    if (!tracking) {
      ctx.fillText(line, x, y)
      return
    }
    for (const ch of Array.from(line)) {
      ctx.fillText(ch, x, y)
      x += measure(ch) * size + tracking
    }
  })
}

/** 默认角标：圆角胶囊 */
function pillBadge({ ctx, pal }: PaintEnv, b: Rect) {
  ctx.fillStyle = pal.badgeBg
  roundRect(ctx, b.x, b.y, b.w, b.h, b.h / 2)
  ctx.fill()
}

export interface DrawCoverOptions {
  layout: CoverLayout
  size: CoverSizeId
  text: CoverText
  /** 封面主色（见 coverColor） */
  primary: string
  /** 输出倍数：1 为标准尺寸，2 为高清 */
  scale?: number
}

/** 把一张封面画到 ctx 上（画布尺寸由调用方设为 尺寸 × scale），返回排版结果 */
export function drawCover(ctx: CanvasRenderingContext2D, o: DrawCoverOptions): PlacedCover {
  const { w, h } = COVER_SIZES[o.size]
  const scale = o.scale ?? 1
  const frame = o.layout.frames[o.size]
  const pal = o.layout.palette(o.primary)
  const text = cleanCoverText(o.text)
  const env: PaintEnv = {
    ctx,
    w,
    h,
    size: o.size,
    frame,
    pal,
    primary: o.primary,
    text,
    rand: seeded(hashSeed(`${o.layout.id}:${o.size}`)),
  }
  const measureFor = canvasMeasure(ctx)

  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.save()
  o.layout.background(env)
  ctx.restore()

  const placed = layoutCover(frame, text, measureFor)
  ctx.save()
  o.layout.decorate?.(env, placed)
  ctx.restore()

  if (placed.badge) {
    ctx.save()
    ;(o.layout.badge ?? pillBadge)(env, placed.badge.box)
    ctx.restore()
    drawPlaced(ctx, placed.badge, pal.badgeText, measureFor(placed.badge.style))
  }
  if (placed.title) {
    ctx.save()
    o.layout.titleEffect?.(env)
    drawPlaced(ctx, placed.title, pal.title, measureFor(placed.title.style))
    ctx.restore()
  }
  if (placed.subtitle) drawPlaced(ctx, placed.subtitle, pal.subtitle, measureFor(placed.subtitle.style))
  ctx.restore()
  return placed
}

/** 画到 canvas 元素上（会重设画布尺寸） */
export function renderCover(canvas: HTMLCanvasElement, o: DrawCoverOptions): PlacedCover {
  const { w, h } = COVER_SIZES[o.size]
  const scale = o.scale ?? 1
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持 canvas，无法生成封面')
  return drawCover(ctx, o)
}

/** 导出 PNG。只用了系统字体和矢量图形，画布不会被跨域资源污染 */
export function coverPng(o: DrawCoverOptions): Promise<Blob> {
  const canvas = document.createElement('canvas')
  renderCover(canvas, o)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('导出图片失败'))), 'image/png'),
  )
}

/** 下载文件名：标题-头条封面-900x383.png */
export function coverFileName(title: string, size: CoverSizeId, scale = 1): string {
  const s = COVER_SIZES[size]
  const base = plainText(title).replace(/\s+/g, ' ').replace(/[\\/:*?"<>|]/g, '_').slice(0, 30) || '封面'
  return `${base}-${s.name}-${s.w * scale}x${s.h * scale}.png`
}
