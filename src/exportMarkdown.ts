import { downloadFile, safeName } from './core/clipboard'
import { titleOf } from './store'
import { toast } from './toast'

export function exportMarkdown(content: string, title = titleOf(content)) {
  downloadFile(`${safeName(title)}.md`, content, 'text/markdown')
  toast('已导出 Markdown')
}
