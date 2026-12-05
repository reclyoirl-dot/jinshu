import { copyRichText } from './core/clipboard'
import { lintHtml } from './core/lint'
import type { RenderResult } from './core/render'
import { toast } from './toast'

export async function copyArticle(article: RenderResult) {
  await copyRichText(article.html, article.text)
  const issues = lintHtml(article.html)
  // 有错误级问题或广告法极限词时照常复制，只提醒用户去看兼容检测
  const errors = issues.filter((i) => i.level === 'error').length
  const adWords = issues.filter((i) => i.rule === 'ad-extreme-word').length
  const adTip = adWords ? `${adWords} 处疑似广告法极限词` : ''
  if (errors) toast(`已复制，但有 ${errors} 个问题会导致公众号显示异常${adTip && `，另有 ${adTip}`}，详见预览区「兼容检测」`, 'warning')
  else if (adWords) toast(`已复制。文中有 ${adTip}，发布前建议替换，详见预览区「兼容检测」`, 'warning')
  else toast('已复制，可粘贴到公众号后台')
}
