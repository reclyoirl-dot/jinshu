// 双十一 / 电商动图：灯牌横幅、红包雨、限时抢购闪光标签（固定双十一红金配色，不做颜色变体）
import { FONT, TAU, rng, star4, svg, wave } from './lib.mjs'

const RED = '#e8402f'
const DEEP = '#b52a1f'
const GOLD = '#ffd36a'
const NUM = `'DIN Alternate','Arial Black',Arial,${FONT}`

/** 红包：中心 (0,0)，宽 26 高 34 */
const envelope = `<rect x="-13" y="-17" width="26" height="34" rx="4" fill="${RED}"/>
  <path d="M-13,-10 V-13 Q-13,-17 -9,-17 H9 Q13,-17 13,-13 V-10 Q0,2 -13,-10Z" fill="${DEEP}"/>
  <circle cy="-4" r="5" fill="${GOLD}"/>`

/** 金币：中心 (0,0)，半径 10 */
const coin = `<circle r="10" fill="#ffc53d"/><circle r="7" fill="none" stroke="#e8a317" stroke-width="1.5"/>
  <text y="4.5" font-family="${NUM}" font-size="11" font-weight="bold" text-anchor="middle" fill="#c27c0e">¥</text>`

export default [
  {
    id: 'ec-carnival',
    name: '双十一狂欢灯牌',
    category: 'title',
    tags: ['电商', '节日', '双十一'],
    width: 640,
    height: 200,
    frames: 24,
    fps: 12,
    display: '100%',
    render: (t) => {
      // 一圈灯泡做「跑马灯」：每 1/6 循环前进一格，三格一轮，6 步正好回到起点
      const step = Math.floor(t * 6) % 3
      const bulbs = []
      for (let x = 46; x <= 594; x += 24) bulbs.push([x, 31], [x, 169])
      for (let y = 55; y <= 145; y += 22.5) bulbs.push([31, y], [609, y])
      const bulb = ([x, y], i) => {
        const lit = (i + step) % 3 === 0
        return lit
          ? `<circle cx="${x}" cy="${y}" r="9" fill="${GOLD}" opacity=".35"/><circle cx="${x}" cy="${y}" r="5" fill="#fff6d2"/>`
          : `<circle cx="${x}" cy="${y}" r="4.5" fill="${DEEP}"/>`
      }
      const pulse = 1 + 0.025 * wave(t)
      return svg(
        640,
        200,
        `<rect x="16" y="16" width="608" height="168" rx="26" fill="${RED}"/>
        <rect x="46" y="46" width="548" height="108" rx="14" fill="none" stroke="${GOLD}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>
        ${bulbs.map(bulb).join('')}
        <g transform="translate(320 106) scale(${pulse.toFixed(4)})">
          <text x="4" y="4" font-family="${NUM}" font-size="78" font-weight="900" text-anchor="middle" fill="${DEEP}" letter-spacing="4">11.11</text>
          <text x="0" y="0" font-family="${NUM}" font-size="78" font-weight="900" text-anchor="middle" fill="${GOLD}" letter-spacing="4">11.11</text>
        </g>
        <text x="320" y="145" font-family="${FONT}" font-size="22" font-weight="bold" text-anchor="middle" fill="#fff" letter-spacing="12">狂欢购物节</text>
        ${star4(120, 92, 9 * (0.5 + 0.5 * Math.abs(wave(t))), GOLD)}
        ${star4(520, 84, 7 * (0.5 + 0.5 * Math.abs(wave(t, 0.25))), '#fff6d2')}
        ${star4(150, 128, 5 * (0.5 + 0.5 * Math.abs(wave(t, 0.5))), '#fff6d2')}
        ${star4(494, 126, 8 * (0.5 + 0.5 * Math.abs(wave(t, 0.75))), GOLD)}`,
      )
    },
  },
  {
    id: 'ec-hongbao-rain',
    name: '双十一红包雨',
    category: 'title',
    tags: ['电商', '节日', '双十一', '红包'],
    width: 640,
    height: 220,
    frames: 30,
    fps: 15,
    display: '100%',
    render: (t) => {
      // 下落类无缝循环：每一片在一个循环里走完整数个「下落周期」
      const r = rng(1111)
      const span = 280
      let pieces = ''
      for (let i = 0; i < 30; i++) {
        const x0 = 20 + r() * 600
        const y0 = r() * span
        const k = 1 + Math.floor(r() * 2)
        const phase = r()
        const size = 0.75 + r() * 0.45
        const y = ((y0 + k * t * span) % span) - 40
        const x = x0 + 10 * Math.sin(TAU * (t * k + phase))
        const rot = 18 * Math.sin(TAU * (t * k + phase + 0.25))
        pieces += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${size.toFixed(2)})">${i % 3 === 2 ? coin : envelope}</g>`
      }
      return svg(
        640,
        220,
        `<rect width="640" height="220" fill="#fff4ef"/>
        ${pieces}
        <rect x="190" y="74" width="260" height="72" rx="36" fill="#fff" opacity=".95"/>
        <rect x="190" y="74" width="260" height="72" rx="36" fill="none" stroke="${RED}" stroke-width="3"/>
        <text x="320" y="122" font-family="${FONT}" font-size="32" font-weight="bold" text-anchor="middle" fill="${RED}" letter-spacing="4">红包雨来袭</text>`,
      )
    },
  },
  {
    id: 'ec-flash-tag',
    name: '限时抢购闪光标签',
    category: 'title',
    tags: ['电商', '节日', '双十一', '潮流'],
    width: 360,
    height: 140,
    frames: 20,
    display: '56%',
    render: (t) => {
      const sweep = -120 + t * 560
      const glow = 0.5 + 0.5 * Math.abs(wave(t))
      const bolt = t % 0.5 < 0.12 ? 0.35 : 1
      return svg(
        360,
        140,
        `<defs>
          <linearGradient id="shine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
          <clipPath id="tag"><path d="M58,30 H312 Q326,30 326,44 V96 Q326,110 312,110 H58 L30,70 Z"/></clipPath>
        </defs>
        <path d="M58,30 H312 Q326,30 326,44 V96 Q326,110 312,110 H58 L30,70 Z" fill="none" stroke="${GOLD}" stroke-width="${(4 + 8 * glow).toFixed(1)}" stroke-opacity="${(0.15 + 0.35 * glow).toFixed(2)}" stroke-linejoin="round"/>
        <path d="M58,30 H312 Q326,30 326,44 V96 Q326,110 312,110 H58 L30,70 Z" fill="${RED}"/>
        <circle cx="58" cy="70" r="7" fill="#fff4ef"/>
        <path transform="translate(80 46)" d="M14,0 L0,26 H11 L7,48 L26,18 H14 L19,0 Z" fill="${GOLD}" opacity="${bolt}"/>
        <text x="206" y="84" font-family="${FONT}" font-size="38" font-weight="bold" font-style="italic" text-anchor="middle" fill="#fff" letter-spacing="4">限时抢购</text>
        <g clip-path="url(#tag)"><rect x="${sweep.toFixed(1)}" y="20" width="70" height="100" fill="url(#shine)" transform="skewX(-20)"/></g>
        ${star4(334, 26, 8 * glow, GOLD)}${star4(24, 112, 6 * (1 - glow) + 2, GOLD)}`,
      )
    },
  },
]
