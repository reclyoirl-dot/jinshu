import { useState } from 'react'
import { PRESET_COLORS } from '../config'
import { isValidHex, parseHex } from '../core/color'
import { useStudio } from '../store'
import { useResolvedStyle } from '../useRendered'
import { Popover } from './ui'

function Palette({ color, close }: { color: string; close: () => void }) {
  const [value, setValue] = useState(color)
  const setPrimary = useStudio(s => s.setPrimary)
  function choose(input: string) {
    if (!isValidHex(input)) return
    setPrimary('#' + parseHex(input).map(n => n.toString(16).padStart(2, '0')).join(''))
    close()
  }
  return <form className="space-y-3 p-3" onSubmit={e => { e.preventDefault(); choose(value) }}>
    <label className="block text-xs font-semibold" htmlFor="brand-hex">品牌色</label>
    <div className="grid grid-cols-6 gap-2">{PRESET_COLORS.map(c =>
      <button type="button" key={c} aria-label={'使用 ' + c} onClick={() => choose(c)}
        className="h-7 rounded-full border border-black/10" style={{ background: c }} />)}</div>
    <div className="flex gap-2">
      <input id="brand-hex" aria-label="十六进制品牌色" autoFocus value={value} maxLength={7} onChange={e => setValue(e.target.value)}
        className="min-w-0 flex-1 rounded-md border border-slate-300 bg-transparent px-2 text-sm" />
      <button disabled={!isValidHex(value)} className="rounded-md border-0 bg-brand px-2 py-1 text-sm text-white disabled:opacity-40">使用</button>
    </div>
  </form>
}

export default function BrandColor() {
  const { primary } = useResolvedStyle()
  return <Popover width={218} trigger={(open, toggle) =>
    <button type="button" onClick={toggle} title="选择品牌色" aria-label="选择品牌色" aria-expanded={open}
      className="mx-1 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-transparent dark:border-white/15">
      <span className="h-4 w-4 rounded-full ring-1 ring-black/10" style={{ background: primary }} />
    </button>}>{close => <Palette color={primary} close={close} />}</Popover>
}
