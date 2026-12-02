import { EditorView } from '@codemirror/view'
import { afterEach, expect, it, vi } from 'vitest'
import { uploadImage } from '../src/core/imageHost'
import { getEditorView, setEditorView } from '../src/editorBridge'
import { uploadImagesToEditor, UPLOAD_PLACEHOLDER, uploadTracker } from '../src/imageUpload'
import { useStudio } from '../src/store'

vi.mock('../src/core/imageHost', async (original) => ({
  ...await original<typeof import('../src/core/imageHost')>(),
  imageHostProblem: () => null,
  uploadImage: vi.fn(),
}))

function openDraft(content: string) {
  getEditorView()?.destroy()
  useStudio.getState().newDoc(content)
  const view = new EditorView({
    doc: content, extensions: [uploadTracker, EditorView.updateListener.of((u) => {
      if (u.docChanged) useStudio.getState().setContent(u.state.doc.toString())
    })],
  })
  setEditorView(view)
  return view
}

function pendingUpload() {
  let finish!: (url: string) => void
  vi.mocked(uploadImage).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
  return async (url: string) => { finish(url); await Promise.resolve(); await Promise.resolve() }
}

const file = new File(['image'], '图.png', { type: 'image/png' })

afterEach(() => {
  getEditorView()?.destroy()
  setEditorView(null)
  vi.clearAllMocks()
})

it('删除第一张图的占位符后，第一张图不能占用第二张图的位置', async () => {
  const view = openDraft('')
  const first = pendingUpload()
  const second = pendingUpload()
  uploadImagesToEditor([file, file], view)
  view.dispatch({ changes: { from: 0, to: UPLOAD_PLACEHOLDER.length + 2 } })
  await first('https://example.org/1.png')
  expect(view.state.doc.toString()).toBe(UPLOAD_PLACEHOLDER)
  await second('https://example.org/2.png')
  expect(view.state.doc.toString()).toBe('![](https://example.org/2.png)')
})

it('离开草稿后两张图片乱序返回，结果写回原稿，当前稿可继续编辑', async () => {
  const view = openDraft('原稿')
  const id = useStudio.getState().currentId
  const first = pendingUpload()
  const second = pendingUpload()
  uploadImagesToEditor([file, file], view, 2)
  const other = openDraft('另一篇')
  other.dispatch({ changes: { from: 0, insert: '新 · ' } })
  await second('https://example.org/2.png')
  await first('https://example.org/1.png')
  expect(useStudio.getState().docs.find(d => d.id === id)?.content).toBe('原稿\n\n![](https://example.org/1.png)\n\n![](https://example.org/2.png)')
  expect(other.state.doc.toString()).toBe('新 · 另一篇')
})

it('上传期间删除原稿，迟到的结果不重新创建文稿', async () => {
  const view = openDraft('待删除')
  const id = useStudio.getState().currentId
  const finish = pendingUpload()
  uploadImagesToEditor([file], view)
  const other = openDraft('保留')
  useStudio.getState().deleteDoc(id)
  await finish('https://example.org/image.png')
  expect(useStudio.getState().docs.some(d => d.id === id)).toBe(false)
  expect(other.state.doc.toString()).toBe('保留')
})

it('替换选中文字的图片上传失败时，恢复原文及原有空行', async () => {
  vi.mocked(uploadImage).mockRejectedValueOnce(new Error('上传失败'))
  const source = '开头\n\n这里是原稿\n\n结尾'
  const view = openDraft(source)
  const from = source.indexOf('是')
  view.dispatch({ selection: { anchor: from, head: from + 1 } })
  uploadImagesToEditor([file], view)
  await Promise.allSettled(vi.mocked(uploadImage).mock.results.map(result => result.value))
  expect(view.state.doc.toString()).toBe(source)
})
