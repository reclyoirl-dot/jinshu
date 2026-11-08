import { Check, Download, RotateCcw } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PRESET_COLORS } from '../config'
import { downloadBlob } from '../core/clipboard'
import {
  COVER_SIZES,
  coverColor,
  coverFileName,
  coverLayouts,
  coverPng,
  getCoverLayout,
  renderCover,
  type CoverLayout,
  type CoverSizeId,
  type CoverText,
} from '../core/cover'
import { useCurrentDoc } from '../store'
import { useCover, useCoverText } from '../store/cover'
import { toast } from '../toast'
import { useResolvedStyle } from '../useRendered'
import { SectionTitle, Switch, cx } from './ui'

const card = 'rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-800'

const input =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 dark:border-white/10 dark:bg-white/5 dark:text-slate-100'

const BADGE_PRESETS = ['原创', '干货', '必读', '新品', '限时福利', '双11']

const TAG_COLOR: Record<CoverLayout['tag'], string> = {
  通用: 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300',
  科技: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
  文艺: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  资讯: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  双十一: 'bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-300',
}

/** 实时绘制的封面画布；显示尺寸由 CSS 控制 */
function CoverCanvas({
  layout,
  size,
  text,
  primary,
  scale = 1,
  className,
}: {
  layout: CoverLayout
  size: CoverSizeId
  text: CoverText
  primary: string
  scale?: number
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) renderCover(ref.current, { layout, size, text, primary, scale })
  }, [layout, size, text, primary, scale])
  const { w, h, name } = COVER_SIZES[size]
  return <canvas ref={ref} className={className} style={{ aspectRatio: `${w} / ${h}` }} role="img" aria-label={`${layout.name} · ${name}`} />
}

function Swatch({ color, active, title, onClick, children }: { color: string; active: boolean; title: string; onClick: () => void; children?: ReactNode }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={cx(
        'relative flex aspect-square items-center justify-center rounded-full border-0 p-0 transition-transform hover:scale-110',
        active && 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-800',
      )}
      style={{ background: color, ['--tw-ring-color' as string]: color }}
    >
      {active ? <Check size={14} color="#fff" strokeWidth={3} className="drop-shadow" /> : children}
    </button>
  )
}

export default function CoverPanel() {
  const doc = useCurrentDoc()
  const style = useResolvedStyle()
  const layoutId = useCover((s) => s.layoutId)
  const color = useCover((s) => s.color)
  const badge = useCover((s) => s.badge)
  const hd = useCover((s) => s.hd)
  const { setLayout, setColor, setBadge, setHd, setTitle, setSubtitle } = useCover.getState()
  const custom = useCoverText(doc.id)
  const [busy, setBusy] = useState(false)

  const layout = getCoverLayout(layoutId)
  const primary = coverColor(layout, color, style.primary)
  const liveText = useMemo<CoverText>(
    () => ({ title: custom.title?.trim() ? custom.title : doc.title, subtitle: custom.subtitle, badge }),
    [custom.title, custom.subtitle, doc.title, badge],
  )
  // 输入时先更新输入框，画布稍后跟上，避免打字卡顿
  const text = useDeferredValue(liveText)
  const scale = hd ? 2 : 1

  const download = async (sizes: CoverSizeId[]) => {
    setBusy(true)
    try {
      for (const size of sizes) {
        const blob = await coverPng({ layout, size, text: liveText, primary, scale })
        downloadBlob(coverFileName(liveText.title, size, scale), blob)
      }
      toast(sizes.length > 1 ? '两张封面已导出' : `${COVER_SIZES[sizes[0]].name}已导出`)
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const sizeHint = (id: CoverSizeId) => `${COVER_SIZES[id].w * scale}×${COVER_SIZES[id].h * scale}`
  const followLabel = layout.defaultColor ? `${layout.name}版式配色` : '文章主色'

  return (
    <div className="space-y-5 p-4">
      <section className={card}>
        <SectionTitle extra={<span className="text-[11px] text-slate-400">{sizeHint('cover')}</span>}>头条封面 · 2.35:1</SectionTitle>
        <CoverCanvas layout={layout} size="cover" text={text} primary={primary} className="block h-auto w-full rounded-lg ring-1 ring-slate-900/5 dark:ring-white/10" />
        <div className="mt-4 flex items-end gap-4">
          <div className="w-[38%] shrink-0">
            <SectionTitle>分享小图 · 1:1</SectionTitle>
            <CoverCanvas layout={layout} size="square" text={text} primary={primary} className="block h-auto w-full rounded-lg ring-1 ring-slate-900/5 dark:ring-white/10" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <button
              disabled={busy}
              onClick={() => download(['cover', 'square'])}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border-0 bg-brand px-3 text-sm font-semibold text-white shadow-sm shadow-brand/30 transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <Download size={15} /> 下载两张
            </button>
            <div className="grid grid-cols-2 gap-2">
              {(['cover', 'square'] as const).map((id) => (
                <button
                  key={id}
                  disabled={busy}
                  onClick={() => download([id])}
                  title={`下载 PNG（${sizeHint(id)}）`}
                  className="h-8 truncate rounded-lg border border-slate-200 bg-white px-1 text-xs text-slate-600 hover:border-brand/50 hover:text-brand disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  {COVER_SIZES[id].name}
                </button>
              ))}
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-600 dark:text-slate-300">2 倍高清</span>
              <Switch checked={hd} onChange={setHd} />
            </label>
            <p className="text-[11px] leading-snug text-slate-400">PNG · {sizeHint('cover')} / {sizeHint('square')}</p>
          </div>
        </div>
      </section>

      <section className={cx(card, 'space-y-4')}>
        <div>
          <SectionTitle
            extra={
              custom.title !== null && (
                <button className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-xs text-brand" onClick={() => setTitle(doc.id, null)}>
                  <RotateCcw size={12} /> 用文章标题
                </button>
              )
            }
          >
            主标题
          </SectionTitle>
          <textarea
            rows={2}
            className={cx(input, 'resize-none py-2 leading-snug [font-family:inherit]')}
            value={custom.title ?? doc.title}
            placeholder={doc.title}
            maxLength={60}
            onChange={(e) => setTitle(doc.id, e.target.value)}
          />
          <p className="mt-1 text-[11px] text-slate-400">默认取文章标题；字多时自动换行、缩小字号，回车可手动断行</p>
        </div>
        <div>
          <SectionTitle>副标题</SectionTitle>
          <input
            className={cx(input, 'h-9')}
            value={custom.subtitle}
            placeholder="可选，一句话说明亮点"
            maxLength={40}
            onChange={(e) => setSubtitle(doc.id, e.target.value)}
          />
        </div>
        <div>
          <SectionTitle>角标</SectionTitle>
          <input className={cx(input, 'h-9')} value={badge} placeholder="可选，如：原创、干货" maxLength={12} onChange={(e) => setBadge(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {BADGE_PRESETS.map((b) => (
              <button
                key={b}
                onClick={() => setBadge(badge === b ? '' : b)}
                className={cx(
                  'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
                  badge === b
                    ? 'border-transparent bg-brand text-white'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-brand/50 hover:text-brand dark:border-white/10 dark:bg-white/5 dark:text-slate-300',
                )}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
        <div>
          <SectionTitle
            extra={
              color && (
                <button className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-xs text-brand" onClick={() => setColor(null)}>
                  <RotateCcw size={12} /> {followLabel}
                </button>
              )
            }
          >
            主色
          </SectionTitle>
          <div className="grid grid-cols-8 gap-2">
            <Swatch color={coverColor(layout, null, style.primary)} active={!color} title={`跟随${followLabel}`} onClick={() => setColor(null)}>
              <span className="text-[10px] font-bold text-white drop-shadow">跟</span>
            </Swatch>
            {layout.defaultColor && (
              <Swatch color={style.primary} active={color?.toLowerCase() === style.primary.toLowerCase()} title="文章主色" onClick={() => setColor(style.primary)}>
                <span className="text-[10px] font-bold text-white drop-shadow">文</span>
              </Swatch>
            )}
            {PRESET_COLORS.map((c) => (
              <Swatch key={c} color={c} active={color?.toLowerCase() === c} title={c} onClick={() => setColor(c)} />
            ))}
            <label
              className="relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-full"
              title="自定义颜色"
              style={{ background: 'conic-gradient(#f5455c, #ff8a00, #ffd400, #07c160, #1e80ff, #7c5cff, #f5455c)' }}
            >
              <input type="color" value={primary} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              <span className="h-3 w-3 rounded-full bg-white" />
            </label>
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>版式 · {coverLayouts.length}</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {coverLayouts.map((l) => {
            const active = l.id === layout.id
            return (
              <button
                key={l.id}
                title={l.description}
                onClick={() => setLayout(l.id)}
                className={cx(
                  'group block overflow-hidden rounded-xl border-0 bg-white p-0 text-left shadow-sm ring-1 transition-all hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-800',
                  active ? 'ring-2 ring-brand' : 'ring-slate-200/80 dark:ring-white/10',
                )}
              >
                <CoverCanvas layout={l} size="cover" text={text} primary={coverColor(l, color, style.primary)} scale={0.4} className="block h-auto w-full" />
                <div className="flex items-center gap-1.5 px-2.5 py-2">
                  <span className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">{l.name}</span>
                  <span className={cx('shrink-0 rounded px-1.5 py-px text-[10px]', TAG_COLOR[l.tag])}>{l.tag}</span>
                  {active && <Check size={14} className="ml-auto shrink-0 text-brand" />}
                </div>
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          图片在浏览器本地生成，只用系统字体，不会上传任何内容。头条封面对应消息列表里的大图，分享小图对应转发卡片、次条等方形缩略图。
        </p>
      </section>
    </div>
  )
}
