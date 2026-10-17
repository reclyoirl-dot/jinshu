import type { Rect } from './paint'
import type { FitResult } from './text'

export type CoverSizeId = 'cover' | 'square'

export interface CoverSize {
  id: CoverSizeId
  name: string
  ratio: string
  /** 导出尺寸（1 倍） */
  w: number
  h: number
}

export const COVER_SIZES: Record<CoverSizeId, CoverSize> = {
  cover: { id: 'cover', name: '头条封面', ratio: '2.35:1', w: 900, h: 383 },
  square: { id: 'square', name: '分享小图', ratio: '1:1', w: 500, h: 500 },
}

export type CoverFont = 'sans' | 'serif' | 'mono'

/** 一段文字的排版规则 */
export interface TextStyle {
  font: CoverFont
  weight: number
  /** 字号范围（px），放不下时从 maxSize 逐级缩到 minSize */
  maxSize: number
  minSize: number
  maxLines: number
  /** 行高倍数 */
  lineHeight: number
  /** 字间距（em） */
  tracking?: number
  /** 在排版区域之外再限制的最大行宽（px），例如两侧要留出装饰线 */
  maxWidth?: number
}

/** 角标：按文字宽度自动伸缩的小标签 */
export interface BadgeSlot extends TextStyle {
  /** 锚点 */
  x: number
  y: number
  /** 锚点在角标的哪一侧：left 表示 x 是左边缘，right 表示右边缘 */
  anchor: 'left' | 'right'
  /** top 表示 y 是上边缘，bottom 表示下边缘 */
  vanchor: 'top' | 'bottom'
  padX: number
  padY: number
  /** 角标整体最大宽度（含内边距） */
  maxWidth: number
  /** 方形（印章） */
  square?: boolean
}

/** 某个尺寸下的版面：主副标题在 box 里作为一组对齐 */
export interface CoverFrame {
  box: Rect
  align: 'left' | 'center'
  valign: 'top' | 'middle' | 'bottom'
  /** 主副标题之间的距离 */
  gap: number
  title: TextStyle
  /** 不写表示这个尺寸不显示副标题 */
  subtitle?: TextStyle
  /** 不写表示这个尺寸不显示角标 */
  badge?: BadgeSlot
}

export interface CoverPalette {
  /** 标题所在位置的底色 */
  bg: string
  title: string
  subtitle: string
  /** 装饰色 */
  accent: string
  badgeBg: string
  badgeText: string
  /** 标题下方还可能出现的其它底色（装饰图形），用于对比度检查 */
  behind?: string[]
}

export interface CoverText {
  title: string
  subtitle: string
  badge: string
}

/** 排好版的一段文字 */
export interface PlacedText extends FitResult {
  style: TextStyle
  align: 'left' | 'center'
  /** 排版区域：行按 align 在区域内对齐 */
  area: Rect
  /** 文字实际占据的矩形 */
  rect: Rect
}

export interface PlacedBadge extends PlacedText {
  /** 角标外框（含内边距） */
  box: Rect
}

export interface PlacedCover {
  title: PlacedText | null
  subtitle: PlacedText | null
  badge: PlacedBadge | null
}

export interface PaintEnv {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  size: CoverSizeId
  frame: CoverFrame
  pal: CoverPalette
  primary: string
  text: CoverText
  /** 可复现的随机数（种子 = 版式 + 尺寸） */
  rand: () => number
}

export type CoverTag = '通用' | '科技' | '文艺' | '资讯' | '双十一'

export interface CoverLayout {
  id: string
  name: string
  tag: CoverTag
  description: string
  /** 版式自带的主色（如双十一红）；不写则默认跟随文章主色 */
  defaultColor?: string
  palette: (primary: string) => CoverPalette
  frames: Record<CoverSizeId, CoverFrame>
  /** 背景与装饰 */
  background: (env: PaintEnv) => void
  /** 依赖文字位置的装饰（如标题上方的色条），在文字之前绘制 */
  decorate?: (env: PaintEnv, placed: PlacedCover) => void
  /** 角标外形，不写则画圆角胶囊 */
  badge?: (env: PaintEnv, box: Rect) => void
  /** 绘制主标题前对 ctx 的额外设置（如投影） */
  titleEffect?: (env: PaintEnv) => void
}
