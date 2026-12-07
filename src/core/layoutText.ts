import type { BlockContext } from './types'
import { legible } from './color'

const FIELD = /^(\s*(?:\*\*|__)?((?:活动|报名|集合|举办|开始|截止)?时间|(?:活动|集合|举办)?地点|(?:报名(?:方式|入口|链接|渠道)?)|参与方式)(?:\*\*|__)?\s*[：:](?:\*\*|__)?\s*)(.+)$/
export const fieldOf = (line: string) => line.match(FIELD)

/** 内部排版容器保留作者每一行源码，只在渲染时设置行距和字段标签。 */
export function renderLayoutText(raw: string, role: string, ctx: BlockContext) {
  if (role === 'lead') {
    return '<section style="padding:6px 16px;margin:1.25em 0;border-left:3px solid ' + ctx.color.main +
      ';background:' + ctx.color.tint(0.94) + ';border-radius:0 6px 6px 0">' + ctx.render(raw) + '</section>'
  }
  if (role === 'personal-rich' || role === 'tutorial-rich' || role === 'event-rich') {
    return '<section class="wx-layout-' + role + '">' + ctx.render(raw) + '</section>'
  }
  const fieldCard = role === 'fields'
  const ink = legible(ctx.color.main, ctx.color.tint(0.92), 4.5)
  const rhythm = role === 'personal' ? 'margin:1.15em 0;line-height:1.9' : role === 'tutorial' ? 'margin:0.85em 0;line-height:1.8' : 'margin:0.7em 0;line-height:1.75'
  const lines = raw.trimEnd().split(/\r?\n/).filter((line) => line.trim())
  const paragraphs = lines.map((line) => {
    const field = fieldCard && fieldOf(line)
    if (field) {
      const label = field[1].replace(/\*\*|__/g, '')
      return '<p style="margin:0.5em 0;line-height:1.8"><strong style="color:' + ink + '">' +
        ctx.renderInline(label) + '</strong>' + ctx.renderInline(field[3]) + '</p>'
    }
    return '<p style="' + rhythm + '">' + ctx.renderInline(line) + '</p>'
  })
  const style = fieldCard
    ? 'padding:8px 16px;margin:1.2em 0;border-left:4px solid ' + ctx.color.main + ';background:' + ctx.color.tint(0.94)
    : 'margin:1em 0'
  return '<section style="' + style + '">' + paragraphs.join('') + '</section>'
}
