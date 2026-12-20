import { RangeField } from '../fields.tsx'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type RotateSvgOptions } from './run.ts'

export { defaultOptions }

const ANGLE_PRESETS = [0, 90, 180, 270]

export function Panel({ options: o, onChange }: PanelProps<RotateSvgOptions>) {
  const set = (patch: Partial<RotateSvgOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Rotation</legend>
        <div className="flex flex-wrap gap-1.5">
          {ANGLE_PRESETS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => set({ angle: a })}
              className={`rounded-md border px-2.5 py-1 text-xs ${
                o.angle === a ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:bg-surface-2'
              }`}
            >
              {a}°
            </button>
          ))}
        </div>
        <RangeField label="Custom angle" min={0} max={359} value={o.angle} unit="°" onChange={(angle) => set({ angle })} />
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Flip</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={o.flipH} onChange={(e) => set({ flipH: e.target.checked })} />
          Flip horizontally
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={o.flipV} onChange={(e) => set({ flipV: e.target.checked })} />
          Flip vertically
        </label>
      </fieldset>
    </div>
  )
}
