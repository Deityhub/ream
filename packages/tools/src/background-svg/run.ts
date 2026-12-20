import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { findRootSvgTag, formatNum, getSvgDimensions, setRootAttr } from '../svg-xml.ts'

export type BackgroundSvgOptions = {
  bgColor: string
  paddingPercent: number
  radiusPercent: number
  borderWidth: number
  borderColor: string
}

export const defaultOptions: BackgroundSvgOptions = {
  bgColor: '#f3f4f6',
  paddingPercent: 12,
  radiusPercent: 10,
  borderWidth: 0,
  borderColor: '#d1d5db',
}

export function addSvgBackground(text: string, o: BackgroundSvgOptions): string {
  const root = findRootSvgTag(text)
  const dims = getSvgDimensions(text, 300)
  if (!root || !dims || root.selfClosing) return text

  const vb = dims.viewBox ?? { x: 0, y: 0, width: dims.width, height: dims.height }
  const padPct = Math.max(0, Math.min(50, Number.isFinite(o.paddingPercent) ? o.paddingPercent : 0))
  const pad = Math.max(vb.width, vb.height) * (padPct / 100)
  const bx = vb.x - pad
  const by = vb.y - pad
  const bw = vb.width + pad * 2
  const bh = vb.height + pad * 2

  const rPct = Math.max(0, Math.min(50, Number.isFinite(o.radiusPercent) ? o.radiusPercent : 0))
  const r = Math.min(bw, bh) * (rPct / 100)
  const sw = Math.max(0, Number.isFinite(o.borderWidth) ? o.borderWidth : 0)
  const half = sw / 2

  const rectAttrs = [
    `x="${formatNum(bx + half, 2)}"`,
    `y="${formatNum(by + half, 2)}"`,
    `width="${formatNum(Math.max(1, bw - sw), 2)}"`,
    `height="${formatNum(Math.max(1, bh - sw), 2)}"`,
    r > 0 ? `rx="${formatNum(r, 2)}" ry="${formatNum(r, 2)}"` : '',
    `fill="${o.bgColor || 'none'}"`,
    sw > 0 ? `stroke="${o.borderColor || '#000000'}" stroke-width="${formatNum(sw, 2)}"` : '',
  ].filter(Boolean).join(' ')

  const bgRect = `<rect ${rectAttrs}/>`
  let out = `${text.slice(0, root.end)}${bgRect}${text.slice(root.end)}`
  out = setRootAttr(out, 'viewBox', `${formatNum(bx, 2)} ${formatNum(by, 2)} ${formatNum(bw, 2)} ${formatNum(bh, 2)}`)

  if (dims.widthAttr && dims.heightAttr && dims.widthLength && dims.heightLength) {
    if (dims.widthLength.unit !== '%') {
      out = setRootAttr(out, 'width', `${formatNum(dims.widthLength.value * (bw / (vb.width || 1)), 2)}${dims.widthLength.unit}`)
    }
    if (dims.heightLength.unit !== '%') {
      out = setRootAttr(out, 'height', `${formatNum(dims.heightLength.value * (bh / (vb.height || 1)), 2)}${dims.heightLength.unit}`)
    }
  }
  return out
}

export const run: RunFn<BackgroundSvgOptions> = async (files, options, { progress }) => {
  const o: BackgroundSvgOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!getSvgDimensions(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const out = addSvgBackground(text, o)
    outputs.push({
      name: `${baseName(f.name)}-framed.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(out),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}
