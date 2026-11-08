/** 公众号封面生成器：头条封面 2.35:1 与分享小图 1:1，纯前端 canvas 绘制 */
export * from './types'
export { coverLayouts, coverColor, DEFAULT_COVER_LAYOUT, ELEVEN_RED, getCoverLayout, leadChar } from './layouts'
export { canvasMeasure, cleanCoverText, coverFileName, coverPng, drawCover, layoutCover, renderCover, type DrawCoverOptions, type MeasureFor } from './draw'
export { balanceLines, fitText, plainText, textWidth, tokenize, wrapText, type FitOptions, type FitResult, type Measure } from './text'
