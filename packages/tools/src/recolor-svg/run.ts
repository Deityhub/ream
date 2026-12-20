import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { isSvgText } from '../svg-xml.ts'

export type RecolorMode = 'replace' | 'single' | 'currentColor' | 'grayscale' | 'invert'

export type RecolorSvgOptions = {
  mode: RecolorMode
  singleColor: string
  /** map of lowercase original color -> replacement color */
  map: Record<string, string>
}

export const defaultOptions: RecolorSvgOptions = {
  mode: 'single',
  singleColor: '#2563eb',
  map: {},
}

const COLOR_ATTR_RE = /\b(fill|stroke|stop-color)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi
const COLOR_STYLE_RE = /\b(fill|stroke|stop-color)\s*:\s*([^;}"']+)/gi

export function extractSvgColors(text: string): string[] {
  const seen = new Set<string>()
  const add = (raw: string) => {
    const v = raw.trim().toLowerCase()
    if (!v || v === 'none' || v === 'transparent' || v === 'inherit' || v.startsWith('url(')) return
    seen.add(v)
  }
  let m: RegExpExecArray | null
  COLOR_ATTR_RE.lastIndex = 0
  while ((m = COLOR_ATTR_RE.exec(text)) !== null) add(m[2] ?? m[3] ?? '')
  COLOR_STYLE_RE.lastIndex = 0
  while ((m = COLOR_STYLE_RE.exec(text)) !== null) add(m[2] ?? '')
  return [...seen]
}

function parseRgb(color: string): [number, number, number] | null {
  const c = color.trim().toLowerCase()
  const hex3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(c)
  if (hex3) return [parseInt(hex3[1] + hex3[1], 16), parseInt(hex3[2] + hex3[2], 16), parseInt(hex3[3] + hex3[3], 16)]
  const hex6 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(c)
  if (hex6) return [parseInt(hex6[1], 16), parseInt(hex6[2], 16), parseInt(hex6[3], 16)]
  const rgb = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(c)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  const named: Record<string, [number, number, number]> = {
    black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], green: [0, 128, 0],
    blue: [0, 0, 255], yellow: [255, 255, 0], cyan: [0, 255, 255], magenta: [255, 0, 255],
    gray: [128, 128, 128], grey: [128, 128, 128], orange: [255, 165, 0], purple: [128, 0, 128],
  }
  return named[c] ?? null
}

const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`

function transformColor(raw: string, o: RecolorSvgOptions): string {
  const v = raw.trim().toLowerCase()
  if (!v || v === 'none' || v === 'transparent' || v === 'inherit' || v.startsWith('url(')) return raw
  if (o.mode === 'currentColor') return 'currentColor'
  if (o.mode === 'single') return o.singleColor || '#000000'
  if (o.mode === 'replace') return o.map[v] ?? raw
  const rgb = parseRgb(v)
  if (!rgb) return raw
  if (o.mode === 'grayscale') {
    const l = Math.round(0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2])
    return toHex(l, l, l)
  }
  if (o.mode === 'invert') {
    return toHex(255 - rgb[0], 255 - rgb[1], 255 - rgb[2])
  }
  return raw
}

export function recolorSvgText(text: string, o: RecolorSvgOptions): string {
  let out = text.replace(COLOR_ATTR_RE, (_m, attr: string, dq?: string, sq?: string) => {
    const val = dq ?? sq ?? ''
    const next = transformColor(val, o)
    return `${attr}="${next}"`
  })
  out = out.replace(COLOR_STYLE_RE, (_m, prop: string, val: string) => {
    const next = transformColor(val, o)
    return `${prop}:${next}`
  })
  return out
}

export const run: RunFn<RecolorSvgOptions> = async (files, options, { progress }) => {
  const o: RecolorSvgOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!isSvgText(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const out = recolorSvgText(text, o)
    outputs.push({
      name: `${baseName(f.name)}-recolored.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(out),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}
