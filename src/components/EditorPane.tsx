import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { undo } from '@codemirror/commands'
import { languages } from '@codemirror/language-data'
import { Prec } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import CodeMirror from '@uiw/react-codemirror'
import {
  Bold,
  WandSparkles,
  Undo2,
  CheckCircle2,
  Code,
  Heading2,
  Heading3,
  Image,
  ImageUp,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  Quote,
  Strikethrough,
  Table,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { Fragment, useCallback, useEffect, useRef } from 'react'
import { activeBlockTracker, publishActiveBlock, useActiveBlock } from '../activeBlock'
import { getEditorView, insertBlock, prefixLines, setEditorView, wrapSelection } from '../editorBridge'
import { exportMarkdown } from '../exportMarkdown'
import { ensureImageHost, imageDropPaste, uploadImagesToEditor, uploadTracker } from '../imageUpload'
import { registerScroll } from '../scrollSync'
import { useCurrentDoc, useStudio } from '../store'
import { useDraftSaveStatus } from '../store/draftStorage'
import BlockParamsPanel from './BlockParamsPanel'
import BrandColor from './BrandColor'
import ParagraphStylePicker from './ParagraphStylePicker'
import { cx, iconBtn } from './ui'

const editorTheme = EditorView.theme({
  '&': { backgroundColor: 'transparent' },
  '.cm-content': { padding: '20px 0 40vh', maxWidth: '760px', margin: '0 auto' },
  '.cm-line': { padding: '0 24px' },
  '.cm-gutters': { display: 'none' },
  '.cm-activeLine': { backgroundColor: 'rgba(7,193,96,0.05)' },
})

const extensions = [
  markdown({ base: markdownLanguage, codeLanguages: languages }),
  EditorView.lineWrapping,
  editorTheme,
  activeBlockTracker,
  uploadTracker,
  imageDropPaste,
  Prec.high(
    keymap.of([
      { key: 'Mod-b', run: (v) => wrapSelection('**', '**', '加粗文字', v) },
      { key: 'Mod-i', run: (v) => wrapSelection('*', '*', '斜体文字', v) },
      {
        key: 'Mod-s',
        run: (view) => {
          exportMarkdown(view.state.doc.toString())
          return true
        },
      },
    ]),
  ),
]

type Tool = { icon: LucideIcon; title: string; run: () => void }

const GROUPS: Tool[][] = [
  [{ icon: Undo2, title: '撤销', run: () => {
    const view = getEditorView()
    if (view) { undo(view); view.focus() }
  } }],
  [
    { icon: Heading2, title: '二级标题', run: () => prefixLines('## ') },
    { icon: Heading3, title: '三级标题', run: () => prefixLines('### ') },
  ],
  [
    { icon: Bold, title: '加粗 Ctrl+B', run: () => wrapSelection('**', '**', '加粗文字') },
    { icon: Italic, title: '斜体 Ctrl+I', run: () => wrapSelection('*', '*', '斜体文字') },
    { icon: Strikethrough, title: '删除线', run: () => wrapSelection('~~', '~~', '删除文字') },
  ],
  [
    { icon: Quote, title: '引用', run: () => prefixLines('> ') },
    { icon: List, title: '无序列表', run: () => prefixLines('- ') },
    { icon: ListOrdered, title: '有序列表', run: () => prefixLines((i) => `${i + 1}. `) },
  ],
  [
    { icon: Link, title: '链接', run: () => wrapSelection('[', '](https://)', '链接文字') },
    { icon: Image, title: '图片链接', run: () => wrapSelection('![', '](https://)', '图片描述') },
    { icon: Table, title: '表格', run: () => insertBlock('| 标题 | 标题 |\n| --- | --- |\n| 内容 | 内容 |') },
    { icon: Code, title: '代码块', run: () => insertBlock('```js\n\n```') },
    { icon: Minus, title: '分割线', run: () => insertBlock('---') },
  ],
]

/** 统计正文字数（去掉 Markdown 标记与组件语法） */
function countWords(src: string) {
  const text = src
    .replace(/^---[\s\S]*?---/, '')
    .replace(/^:::.*$/gm, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|\-]/g, '')
  const cjk = (text.match(/[一-鿿]/g) ?? []).length
  const words = (text.replace(/[一-鿿]/g, ' ').match(/[A-Za-z0-9]+/g) ?? []).length
  return cjk + words
}

export default function EditorPane({ onLayout }: { onLayout: () => void }) {
  const doc = useCurrentDoc()
  const setContent = useStudio((s) => s.setContent)
  const saveContent = useCallback((value: string) => setContent(value, doc.id), [doc.id, setContent])
  const saveStatus = useDraftSaveStatus()
  const dark = useStudio((s) => s.dark)
  const words = countWords(doc.content)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (saveStatus !== 'unsaved') return
    const warnOnExit = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warnOnExit)
    return () => window.removeEventListener('beforeunload', warnOnExit)
  }, [saveStatus])

  useEffect(
    () => () => {
      setEditorView(null)
      registerScroll('editor', null)
      useActiveBlock.setState({ block: null })
    },
    [],
  )

  const pickImages = () => {
    if (ensureImageHost()) fileRef.current?.click()
  }

  return (
    <div className="flex h-full min-w-0 flex-col bg-white dark:bg-[#1b1d23]">
      <div className="flex h-12 shrink-0 border-b border-slate-200/80 dark:border-white/10">
        <BrandColor />
        <button type="button" disabled={!doc.content.trim()} onClick={onLayout}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border-0 bg-brand px-2.5 text-xs font-semibold text-white disabled:opacity-50">
          <WandSparkles size={15} /> 自动排版
        </button>
        <ParagraphStylePicker key={doc.id} />
        <div className="thin-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2">
          {GROUPS.map((group, gi) => (
            <Fragment key={gi}>
              {gi > 0 && <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-white/10" />}
              {group.map(({ icon: Icon, title, run }) => (
                <button key={title} className={cx(iconBtn, 'h-8 w-8')} title={title} onMouseDown={(e) => e.preventDefault()} onClick={run}>
                  <Icon size={17} />
                </button>
              ))}
            </Fragment>
          ))}
          <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-white/10" />
          <button
            className={cx(iconBtn, 'h-8 w-auto gap-1 px-2 text-xs font-medium')}
            title="上传图片（也可以直接粘贴截图或拖入图片）"
            onMouseDown={(e) => e.preventDefault()}
            onClick={pickImages}
          >
            <ImageUp size={17} /> <span className="hidden xl:inline">上传图片</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const view = getEditorView()
              if (view && e.target.files) uploadImagesToEditor(Array.from(e.target.files), view)
              e.target.value = ''
            }}
          />
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <CodeMirror
          key={doc.id}
          value={doc.content}
          height="100%"
          theme={dark ? 'dark' : 'light'}
          extensions={extensions}
          basicSetup={{ foldGutter: false, lineNumbers: false, highlightActiveLineGutter: false }}
          onChange={saveContent}
          onCreateEditor={(view) => {
            setEditorView(view)
            registerScroll('editor', view.scrollDOM)
            publishActiveBlock(view)
          }}
          className="h-full"
        />
        <BlockParamsPanel />
      </div>
      <div className="flex h-8 shrink-0 items-center gap-4 border-t border-slate-200/80 px-4 text-[11px] text-slate-400 dark:border-white/10">
        <span>{words} 字</span>
        <span>约 {Math.max(1, Math.round(words / 400))} 分钟读完</span>
        <span className="hidden sm:inline">支持 Markdown 与 :::素材 语法</span>
        <span role="status" className={cx('ml-auto inline-flex shrink-0 items-center gap-1', saveStatus === 'saved' ? 'text-emerald-500' : 'text-amber-700 dark:text-amber-300')}>
          {saveStatus === 'saved' ? <><CheckCircle2 size={12} /> 已自动保存</> : (
            <>
              <TriangleAlert size={12} />
              {saveStatus === 'unsaved' ? '本机保存失败' : '本机草稿读取失败'}
              <button className="border-0 bg-transparent px-1 text-inherit underline" onClick={() => exportMarkdown(doc.content, doc.title)}>导出原稿</button>
            </>
          )}
        </span>
      </div>
    </div>
  )
}
