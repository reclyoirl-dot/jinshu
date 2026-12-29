import { describe, expect, it } from 'vitest'
import { units, wrapText } from '../src/blocks/_svgText'

describe('SVG 文字宽度', () => {
  it('中文按 1em、英文字母和数字按 0.58em 估算', () => {
    expect(units('锦书A1')).toBeCloseTo(3.16)
  })
})

describe('SVG 文字换行', () => {
  it('中文恰好填满一行时不提前换行', () => {
    expect(wrapText('春夏秋冬', 2)).toEqual(['春夏', '秋冬'])
  })

  it('中英混排按估算宽度换行', () => {
    expect(wrapText('A甲B乙', 1.6)).toEqual(['A甲', 'B乙'])
  })

  it('行末连续标点不挪到下一行开头', () => {
    expect(wrapText('真的？！是的。', 2)).toEqual(['真的？！', '是的。'])
  })

  it('各段独立换行，去掉段落两端的空白并跳过空行', () => {
    expect(wrapText(' 甲  \n\n 乙丙 \n 丁 ', 4)).toEqual(['甲', '乙丙', '丁'])
  })

  it('空字符串不生成空行', () => {
    expect(wrapText('', 4)).toEqual([])
  })

  it('换行时不拆开代理对', () => {
    expect(wrapText('书📖页', 2)).toEqual(['书📖', '页'])
  })
})
