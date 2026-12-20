import type { PanelProps } from '../panels.ts'
import { defaultOptions, type DataUriFormat, type SvgToDataUriOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange }: PanelProps<SvgToDataUriOptions>) {
  const set = (patch: Partial<SvgToDataUriOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Output format</legend>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['uri', 'URL-encoded Data URI'],
            ['base64', 'Base64 Data URI'],
            ['css', 'CSS background-image'],
            ['img', 'HTML <img> tag'],
          ] as [DataUriFormat, string][]).map(([fmt, label]) => (
            <button
              key={fmt}
              type="button"
              onClick={() => set({ format: fmt })}
              className={`rounded-md border px-2.5 py-1 text-xs ${
                o.format === fmt ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:bg-surface-2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={o.optimizeFirst}
          onChange={(e) => set({ optimizeFirst: e.target.checked })}
          className="mt-0.5"
        />
        <span>
          <span>Optimize SVG first</span>
          <span className="block text-xs text-muted">Strips comments, metadata and extra whitespace for a shorter URI</span>
        </span>
      </label>
    </div>
  )
}
