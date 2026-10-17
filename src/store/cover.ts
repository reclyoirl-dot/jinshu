import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_COVER_LAYOUT } from '../core/cover'

interface CoverState {
  layoutId: string
  /** 自选主色，null 表示跟随（版式自带色或文章主色） */
  color: string | null
  badge: string
  /** 导出 2 倍尺寸 */
  hd: boolean
  /** 下面两项属于某篇文档：切换文档后回到默认 */
  docId: string | null
  /** 自定义主标题，null 表示使用文档标题 */
  title: string | null
  subtitle: string

  setLayout: (id: string) => void
  setColor: (color: string | null) => void
  setBadge: (badge: string) => void
  setHd: (hd: boolean) => void
  setTitle: (docId: string, title: string | null) => void
  setSubtitle: (docId: string, subtitle: string) => void
}

export const useCover = create<CoverState>()(
  persist(
    (set, get) => {
      /** 改的是另一篇文档时，先清掉上一篇的标题设置 */
      const forDoc = (docId: string) => (get().docId === docId ? {} : { docId, title: null, subtitle: '' })
      return {
        layoutId: DEFAULT_COVER_LAYOUT,
        color: null,
        badge: '',
        hd: false,
        docId: null,
        title: null,
        subtitle: '',
        setLayout: (layoutId) => set({ layoutId }),
        setColor: (color) => set({ color }),
        setBadge: (badge) => set({ badge }),
        setHd: (hd) => set({ hd }),
        setTitle: (docId, title) => set({ ...forDoc(docId), title }),
        setSubtitle: (docId, subtitle) => set({ ...forDoc(docId), subtitle }),
      }
    },
    { name: 'jinshu-cover', version: 1 },
  ),
)

/** 当前文档的封面文字：别的文档留下的设置不生效 */
export function useCoverText(docId: string) {
  const own = useCover((s) => s.docId === docId)
  const title = useCover((s) => s.title)
  const subtitle = useCover((s) => s.subtitle)
  return { title: own ? title : null, subtitle: own ? subtitle : '' }
}
