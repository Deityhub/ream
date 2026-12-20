import { useEffect, useState } from 'react'
import { SVG_DEFAULT_QUALITY } from '../svg-common.ts'
import { FormatFields, inputClass, toInt } from '../fields.tsx'
import { getSvgDimensions } from '../svg-xml.ts'
import type { PanelProps } from '../panels.ts'
import type { ConvertSvgBgMode, ConvertSvgOptions, ConvertSvgSizeMode } from './run.ts'

export const defaultOptions: ConvertSvgOptions = {
  format: 'image/png',
  quality: SVG_DEFAULT_QUALITY,
  sizeMode: 'scale',
  scale: 2,
  width: 1200,
  height: 1200,
  bgMode: 'transparent',
  bgColor: '#ffffff',
}

const SCALE_PRESETS = [0.5, 1, 2, 3, 4]
const WIDTH_PRESETS = [512, 1024, 1200, 2048]

export function Panel({ options: o, onChange, files }: PanelProps<ConvertSvgOptions>) {
  const [origSize, setOrigSize] = useState<{ w: number; h: number } | null>(null)
  const file = files[0]

  useEffect(() => {
    if (!file) return setOrigSize(null)
    let live = true
    file.text().then((txt) => {
      if (!live) return
      const d = getSvgDimensions(txt, 512)
      setOrigSize(d ? { w: Math.round(d.width), h: Math.round(d.height) } : null)
    }).catch(() => live && setOrigSize(null))
    return () => { live = false }
  }, [file])

  const set = (patch: Partial<ConvertSvgOptions>) => onChange({ ...o, ...patch })
  const isJpeg = o.format === 'image/jpeg'

  const previewDims = origSize
    ? o.sizeMode === 'scale'
      ? `${Math.max(1, Math.round(origSize.w * o.scale))} × ${Math.max(1, Math.round(origSize.h * o.scale))} px`
      : o.sizeMode === 'width' && o.width > 0
        ? `${o.width} × ${Math.max(1, Math.round(o.width * (origSize.h / (origSize.w || 1))))} px`
        : o.sizeMode === 'custom' && o.width > 0 && o.height > 0
          ? `${o.width} × ${o.height} px`
          : null
    : null

  return (
    <div className="space-y-4 text-sm">
      <FormatFields format={o.format} quality={o.quality} onChange={set} />

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Output size</legend>
        <div className="flex flex-wrap gap-2">
          {([['scale', 'Scale'], ['width', 'Width'], ['custom', 'Custom']] as [ConvertSvgSizeMode, string][]).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => set({ sizeMode: mode })}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                o.sizeMode === mode
                  ? 'border-accent bg-accent-soft text-accent-ink'
                  : 'border-line hover:bg-surface-2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {o.sizeMode === 'scale' && (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {SCALE_PRESETS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => set({ scale: s })}
                  className={`rounded-md border px-2 py-1 text-xs ${
                    o.scale === s ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:bg-surface-2'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              Custom scale
              <input
                type="number"
                min={0.1}
                max={16}
                step={0.1}
                value={o.scale}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (Number.isFinite(v) && v > 0) set({ scale: v })
                }}
                className={`${inputClass} w-20`}
              />
              ×
            </label>
          </div>
        )}

        {o.sizeMode === 'width' && (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {WIDTH_PRESETS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => set({ width: w })}
                  className={`rounded-md border px-2 py-1 text-xs ${
                    o.width === w ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line hover:bg-surface-2'
                  }`}
                >
                  {w} px
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              Width
              <input
                type="number"
                min={1}
                max={8192}
                value={o.width || ''}
                onChange={(e) => set({ width: toInt(e.target.value) })}
                className={`${inputClass} w-24`}
              />
              px (height keeps aspect ratio)
            </label>
          </div>
        )}

        {o.sizeMode === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <label className="flex items-center gap-1.5 text-xs text-muted">
              W
              <input
                type="number"
                min={1}
                max={8192}
                value={o.width || ''}
                onChange={(e) => set({ width: toInt(e.target.value) })}
                className={`${inputClass} w-20`}
              />
            </label>
            <span className="text-xs text-muted">×</span>
            <label className="flex items-center gap-1.5 text-xs text-muted">
              H
              <input
                type="number"
                min={1}
                max={8192}
                value={o.height || ''}
                onChange={(e) => set({ height: toInt(e.target.value) })}
                className={`${inputClass} w-20`}
              />
              px
            </label>
          </div>
        )}

        {previewDims && (
          <p className="text-xs text-muted">
            Output: <span className="font-medium text-ink">{previewDims}</span>
            {origSize && ` (original ${origSize.w} × ${origSize.h})`}
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Background</legend>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['transparent', 'Transparent'],
            ['white', 'White'],
            ['black', 'Black'],
            ['custom', 'Custom'],
          ] as [ConvertSvgBgMode, string][]).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              disabled={isJpeg && mode === 'transparent'}
              onClick={() => set({ bgMode: mode })}
              className={`rounded-md border px-2 py-1 text-xs disabled:opacity-40 ${
                o.bgMode === mode || (isJpeg && o.bgMode === 'transparent' && mode === 'white')
                  ? 'border-accent bg-accent-soft text-accent-ink'
                  : 'border-line hover:bg-surface-2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {o.bgMode === 'custom' && (
          <label className="flex items-center gap-2 text-xs text-muted">
            Color
            <input
              type="color"
              value={o.bgColor}
              onChange={(e) => set({ bgColor: e.target.value })}
              className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
            />
            <span className="font-mono text-xs">{o.bgColor}</span>
          </label>
        )}
        {isJpeg && (
          <p className="text-xs text-muted">JPG does not support transparency; white is used unless you choose another color.</p>
        )}
      </fieldset>
    </div>
  )
}
