import { useEffect, useState } from 'react'
import { inputClass, toInt } from '../fields.tsx'
import { getSvgDimensions } from '../svg-xml.ts'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type ResizeSvgOptions, type ResizeSvgUnit } from './run.ts'

export { defaultOptions }

const PERCENT_PRESETS = [50, 75, 100, 150, 200, 400]

export function Panel({ options: o, onChange, files }: PanelProps<ResizeSvgOptions>) {
  const [origSize, setOrigSize] = useState<{ w: number; h: number } | null>(null)
  const file = files[0]

  useEffect(() => {
    if (!file) return setOrigSize(null)
    let live = true
    file.text().then((txt) => {
      if (!live) return
      const d = getSvgDimensions(txt, 300)
      setOrigSize(d ? { w: Math.round(d.width), h: Math.round(d.height) } : null)
    }).catch(() => live && setOrigSize(null))
    return () => { live = false }
  }, [file])

  const set = (patch: Partial<ResizeSvgOptions>) => onChange({ ...o, ...patch })

  const computed = origSize
    ? o.mode === 'percent'
      ? {
          w: Math.max(1, Math.round(origSize.w * ((o.percent || 100) / 100))),
          h: Math.max(1, Math.round(origSize.h * ((o.percent || 100) / 100))),
        }
      : (() => {
          const aspect = origSize.h > 0 ? origSize.w / origSize.h : 1
          if (o.width > 0 && o.height > 0) return { w: o.width, h: o.keepAspect ? Math.max(1, Math.round(o.width / aspect)) : o.height }
          if (o.width > 0) return { w: o.width, h: o.keepAspect ? Math.max(1, Math.round(o.width / aspect)) : origSize.h }
          if (o.height > 0) return { w: o.keepAspect ? Math.max(1, Math.round(o.height * aspect)) : origSize.w, h: o.height }
          return origSize
        })()
    : null

  return (
    <div className="space-y-4 text-sm">
      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-medium">Resize mode</legend>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="resize-svg-mode" checked={o.mode === 'percent'} onChange={() => set({ mode: 'percent' })} />
            By percent
          </label>
          {o.mode === 'percent' && (
            <div className="space-y-2 pl-6">
              <div className="flex flex-wrap gap-1.5">
                {PERCENT_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => set({ percent: p })}
                    className={`rounded-md border px-2 py-1 text-xs ${
                      o.percent === p ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:bg-surface-2'
                    }`}
                  >
                    {p}%
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-muted">
                Percent
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={o.percent || ''}
                  onChange={(e) => set({ mode: 'percent', percent: toInt(e.target.value) })}
                  aria-label="Percent of the original size"
                  className={`${inputClass} w-24`}
                />
                %
              </label>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="resize-svg-mode" checked={o.mode === 'pixels'} onChange={() => set({ mode: 'pixels' })} />
            By dimensions
          </label>
          {o.mode === 'pixels' && (
            <div className="space-y-2 pl-6">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  Width
                  <input
                    type="number"
                    min={1}
                    value={o.width || ''}
                    placeholder={origSize ? String(origSize.w) : 'auto'}
                    onChange={(e) => set({ mode: 'pixels', width: toInt(e.target.value) })}
                    className={`${inputClass} w-24`}
                  />
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  Height
                  <input
                    type="number"
                    min={1}
                    value={o.height || ''}
                    placeholder={o.keepAspect ? 'auto' : origSize ? String(origSize.h) : 'auto'}
                    onChange={(e) => set({ mode: 'pixels', height: toInt(e.target.value) })}
                    className={`${inputClass} w-24`}
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted">
                <input type="checkbox" checked={o.keepAspect} onChange={(e) => set({ keepAspect: e.target.checked })} />
                Keep aspect ratio
              </label>
            </div>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">SVG options</legend>
        <label className="flex items-center gap-2 text-sm">
          Unit
          <select
            value={o.unit}
            onChange={(e) => set({ unit: e.target.value as ResizeSvgUnit })}
            className={inputClass}
          >
            <option value="px">px</option>
            <option value="pt">pt</option>
            <option value="none">Unitless (number only)</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          Aspect fitting
          <select
            value={o.preserveAspectRatio}
            onChange={(e) => set({ preserveAspectRatio: e.target.value as ResizeSvgOptions['preserveAspectRatio'] })}
            className={inputClass}
          >
            <option value="">Keep original</option>
            <option value="xMidYMid meet">Fit inside (meet)</option>
            <option value="xMidYMid slice">Cover &amp; crop (slice)</option>
            <option value="none">Stretch to fill (none)</option>
          </select>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={o.ensureViewBox}
            onChange={(e) => set({ ensureViewBox: e.target.checked })}
            className="mt-0.5"
          />
          <span>
            <span>Add viewBox if missing</span>
            <span className="block text-xs text-muted">Ensures the drawing scales instead of getting clipped</span>
          </span>
        </label>
      </fieldset>

      {computed && origSize && (
        <p className="text-xs text-muted">
          Result: <span className="font-medium text-ink">{computed.w} × {computed.h}</span>
          {o.unit !== 'none' ? ` ${o.unit}` : ''} (original {origSize.w} × {origSize.h})
        </p>
      )}
    </div>
  )
}
