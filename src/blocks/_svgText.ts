/** 估算单个字符的宽度：中文 1em，英文数字约 0.58em */
const charUnits = (ch: string) => (/[\u0000-ÿ]/.test(ch) ? 0.58 : 1)

export const units = (s: string) => Array.from(s).reduce((n, ch) => n + charUnits(ch), 0)

/** 不能出现在行首的标点（避头点） */
export const NO_LINE_START = /[，。、；：？！）》」』”’,.;:?!)]/

/** 按宽度把文字切成多行（SVG 文本不会自动换行） */
export function wrapText(s: string, maxUnits: number): string[] {
  const out: string[] = []
  for (const para of s.split(/\n+/)) {
    let line = ''
    let width = 0
    for (const ch of para.trim()) {
      const cw = charUnits(ch)
      if (width + cw > maxUnits && line && !NO_LINE_START.test(ch)) {
        out.push(line)
        line = ''
        width = 0
      }
      line += ch
      width += cw
    }
    if (line) out.push(line)
  }
  return out
}
