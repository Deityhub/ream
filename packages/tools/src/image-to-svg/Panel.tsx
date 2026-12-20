import { RangeField } from '../fields.tsx'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type ImageToSvgOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange }: PanelProps<ImageToSvgOptions>) {
  const set = (patch: Partial<ImageToSvgOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Trace mode</legend>
        <div className="flex gap-2">
          {([['mono', 'Black & white'], ['color', 'Color']] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => set({ mode })}
              className={`rounded-md border px-2.5 py-1 text-xs ${
                o.mode === mode ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:bg-surface-2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <RangeField label="Detail (max grid size)" min={32} max={256} step={16} value={o.maxSize} unit="px" onChange={(maxSize) => set({ maxSize })} />

      {o.mode === 'mono' ? (
        <div className="space-y-3">
          <RangeField label="Threshold" min={1} max={254} value={o.threshold} onChange={(threshold) => set({ threshold })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={o.invert} onChange={(e) => set({ invert: e.target.checked })} />
            Invert (trace light areas instead)
          </label>
          <label className="flex items-center gap-2 text-sm">
            Vector color
            <input
              type="color"
              value={o.fgColor}
              onChange={(e) => set({ fgColor: e.target.value })}
              className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
            />
            <span className="font-mono text-xs text-muted">{o.fgColor}</span>
          </label>
        </div>
      ) : (
        <RangeField label="Color simplification" min={16} max={128} step={16} value={o.colorStep} onChange={(colorStep) => set({ colorStep })} />
      )}
    </div>
  )
}
