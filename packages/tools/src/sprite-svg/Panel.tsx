import { inputClass } from '../fields.tsx'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type SpriteSvgOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange }: PanelProps<SpriteSvgOptions>) {
  const set = (patch: Partial<SpriteSvgOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <label className="block space-y-1">
        <span className="text-xs text-muted">Symbol ID prefix</span>
        <input
          type="text"
          value={o.prefix}
          onChange={(e) => set({ prefix: e.target.value })}
          placeholder="icon-"
          className={`${inputClass} w-full`}
        />
      </label>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={o.includeUsagePreview}
          onChange={(e) => set({ includeUsagePreview: e.target.checked })}
          className="mt-0.5"
        />
        <span>
          <span>Include visual preview row</span>
          <span className="block text-xs text-muted">Wraps symbols in &lt;defs&gt; and renders each icon side by side</span>
        </span>
      </label>
    </div>
  )
}
