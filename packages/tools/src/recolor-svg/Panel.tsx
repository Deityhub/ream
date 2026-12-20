import { useEffect, useState } from 'react'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, extractSvgColors, type RecolorMode, type RecolorSvgOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange, files }: PanelProps<RecolorSvgOptions>) {
  const [colors, setColors] = useState<string[]>([])
  const file = files[0]

  useEffect(() => {
    if (!file) return setColors([])
    let live = true
    file.text().then((txt) => {
      if (live) setColors(extractSvgColors(txt).slice(0, 24))
    }).catch(() => live && setColors([]))
    return () => { live = false }
  }, [file])

  const set = (patch: Partial<RecolorSvgOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Color mode</legend>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['single', 'Single color'],
            ['replace', 'Swap colors'],
            ['currentColor', 'currentColor'],
            ['grayscale', 'Grayscale'],
            ['invert', 'Invert'],
          ] as [RecolorMode, string][]).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => set({ mode })}
              className={`rounded-md border px-2 py-1 text-xs ${
                o.mode === mode ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:bg-surface-2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      {o.mode === 'single' && (
        <label className="flex items-center gap-2 text-sm">
          New color
          <input
            type="color"
            value={o.singleColor}
            onChange={(e) => set({ singleColor: e.target.value })}
            className="h-8 w-12 cursor-pointer rounded border border-line bg-transparent p-0.5"
          />
          <span className="font-mono text-xs text-muted">{o.singleColor}</span>
        </label>
      )}

      {o.mode === 'replace' && (
        <div className="space-y-2">
          {colors.length === 0 ? (
            <p className="text-xs text-muted">Add an SVG to see its colors.</p>
          ) : (
            <ul className="space-y-2">
              {colors.map((c) => {
                const target = o.map[c] ?? (c.startsWith('#') && c.length === 7 ? c : '#000000')
                return (
                  <li key={c} className="flex items-center gap-2 text-xs">
                    <span className="size-5 rounded border border-line" style={{ backgroundColor: c }} />
                    <span className="w-20 truncate font-mono text-muted">{c}</span>
                    <span>→</span>
                    <input
                      type="color"
                      value={target.startsWith('#') && target.length === 7 ? target : '#000000'}
                      onChange={(e) => set({ map: { ...o.map, [c]: e.target.value } })}
                      className="h-6 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
                    />
                    <span className="font-mono">{o.map[c] ?? c}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {o.mode === 'currentColor' && (
        <p className="text-xs text-muted">Replaces all fills and strokes with <code>currentColor</code> so the icon inherits CSS text color.</p>
      )}
    </div>
  )
}
