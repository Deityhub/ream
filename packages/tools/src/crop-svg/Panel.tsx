import { useEffect, useState } from 'react'
import { CropSurface } from '../CropSurface.tsx'
import { RangeField } from '../fields.tsx'
import { WHOLE } from '../rect.ts'
import { getSvgDimensions } from '../svg-xml.ts'
import type { PanelProps } from '../panels.ts'
import type { CropSvgOptions } from './run.ts'

export const defaultOptions: CropSvgOptions = { ...WHOLE, paddingPercent: 0, updateSize: true }
export const placesActions = true

export function Panel({ options: o, onChange, files, actions }: PanelProps<CropSvgOptions>) {
  const file = files[0]
  const [url, setUrl] = useState<string | null>(null)
  const [origVb, setOrigVb] = useState<{ w: number; h: number } | null>(null)

  useEffect(() => {
    onChange(defaultOptions)
    if (!file) {
      setUrl(null)
      setOrigVb(null)
      return
    }
    const u = URL.createObjectURL(file)
    setUrl(u)
    let live = true
    file.text().then((txt) => {
      if (!live) return
      const d = getSvgDimensions(txt, 300)
      if (d) {
        const vb = d.viewBox ?? { width: d.width, height: d.height }
        setOrigVb({ w: vb.width, h: vb.height })
      }
    }).catch(() => {})
    return () => {
      live = false
      URL.revokeObjectURL(u)
    }
  }, [file])

  const set = (patch: Partial<CropSvgOptions>) => onChange({ ...o, ...patch })

  if (!file || !url) {
    return (
      <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
        <p className="text-sm text-muted">Add an SVG, then drag on it to choose the area to keep.</p>
        {actions}
      </div>
    )
  }

  const cropW = origVb ? Math.round(origVb.w * o.w * (1 + (o.paddingPercent * 2) / 100)) : null
  const cropH = origVb ? Math.round(origVb.h * o.h * (1 + (o.paddingPercent * 2) / 100)) : null

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] 2xl:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="min-w-0 rounded-xl border border-line bg-surface p-4">
        <CropSurface rect={{ x: o.x, y: o.y, w: o.w, h: o.h }} onChange={(r) => set(r)} className="mx-auto flex w-fit max-w-full">
          <img
            src={url}
            alt="The SVG to crop"
            draggable={false}
            className="block max-h-[60vh] max-w-full"
          />
        </CropSurface>
      </div>
      <div className="min-w-0 space-y-4 rounded-xl border border-line bg-surface p-4 text-sm">
        <p className="text-muted">
          Drag a rectangle over the SVG to choose the area to keep.
        </p>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => set(WHOLE)}
            className="rounded-md border border-line px-2 py-1 text-xs hover:bg-surface-2"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              if (!origVb) return
              const aspect = origVb.w / origVb.h
              if (aspect > 1) {
                const w = 1 / aspect
                set({ x: (1 - w) / 2, y: 0, w, h: 1 })
              } else {
                const h = aspect
                set({ x: 0, y: (1 - h) / 2, w: 1, h })
              }
            }}
            className="rounded-md border border-line px-2 py-1 text-xs hover:bg-surface-2"
          >
            Center square
          </button>
        </div>

        <RangeField
          label="Padding"
          min={0}
          max={25}
          value={o.paddingPercent}
          unit="%"
          onChange={(paddingPercent) => set({ paddingPercent })}
        />

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={o.updateSize}
            onChange={(e) => set({ updateSize: e.target.checked })}
            className="mt-0.5"
          />
          <span>
            <span>Update width &amp; height</span>
            <span className="block text-xs text-muted">Matches the cropped aspect ratio</span>
          </span>
        </label>

        {cropW !== null && cropH !== null && (
          <p className="text-xs text-muted">
            Selection: <span className="font-medium text-ink">{Math.round(o.w * 100)}% × {Math.round(o.h * 100)}%</span> ({cropW} × {cropH} units)
          </p>
        )}

        {actions}
      </div>
    </div>
  )
}
