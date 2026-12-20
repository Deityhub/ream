import { RangeField, inputClass } from '../fields.tsx'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type SvgToPdfOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange }: PanelProps<SvgToPdfOptions>) {
  const set = (patch: Partial<SvgToPdfOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <label className="flex items-center gap-2 text-sm">
        Page size
        <select
          value={o.pageSize}
          onChange={(e) => set({ pageSize: e.target.value as SvgToPdfOptions['pageSize'] })}
          className={inputClass}
        >
          <option value="a4">A4</option>
          <option value="letter">US Letter</option>
          <option value="fit">Fit to SVG</option>
        </select>
      </label>

      {o.pageSize !== 'fit' && (
        <RangeField label="Margin" min={0} max={96} value={o.marginPt} unit="pt" onChange={(marginPt) => set({ marginPt })} />
      )}

      <RangeField label="Resolution scale" min={1} max={4} step={0.5} value={o.scale} unit="×" onChange={(scale) => set({ scale })} />

      <label className="flex items-center gap-2 text-sm">
        Background
        <input
          type="color"
          value={o.background}
          onChange={(e) => set({ background: e.target.value })}
          className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
        />
        <span className="font-mono text-xs text-muted">{o.background}</span>
      </label>
    </div>
  )
}
