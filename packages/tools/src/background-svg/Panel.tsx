import { RangeField } from '../fields.tsx'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type BackgroundSvgOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange }: PanelProps<BackgroundSvgOptions>) {
  const set = (patch: Partial<BackgroundSvgOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <label className="flex items-center gap-2 text-sm">
        Background color
        <input
          type="color"
          value={o.bgColor}
          onChange={(e) => set({ bgColor: e.target.value })}
          className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
        />
        <span className="font-mono text-xs text-muted">{o.bgColor}</span>
      </label>

      <RangeField label="Padding" min={0} max={40} value={o.paddingPercent} unit="%" onChange={(paddingPercent) => set({ paddingPercent })} />
      <RangeField label="Corner radius" min={0} max={50} value={o.radiusPercent} unit="%" onChange={(radiusPercent) => set({ radiusPercent })} />
      <RangeField label="Border width" min={0} max={20} value={o.borderWidth} onChange={(borderWidth) => set({ borderWidth })} />

      {o.borderWidth > 0 && (
        <label className="flex items-center gap-2 text-sm">
          Border color
          <input
            type="color"
            value={o.borderColor}
            onChange={(e) => set({ borderColor: e.target.value })}
            className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
          />
          <span className="font-mono text-xs text-muted">{o.borderColor}</span>
        </label>
      )}
    </div>
  )
}
