import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import type { Rect } from '../rect.ts'
import { formatNum, getSvgDimensions, setRootAttr } from '../svg-xml.ts'

export type CropSvgOptions = Rect & {
  /** extra padding around the crop area as a percentage of the cropped box (0–50) */
  paddingPercent: number
  /** update root width/height attributes to match the cropped aspect ratio */
  updateSize: boolean
}

export const run: RunFn<CropSvgOptions> = async (files, options, { progress }) => {
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!getSvgDimensions(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const cropped = cropSvgText(text, options)
    outputs.push({
      name: `${baseName(f.name)}-cropped.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(cropped),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}

export function cropSvgText(text: string, o: CropSvgOptions): string {
  const dims = getSvgDimensions(text, 300)
  if (!dims) return text

  const vb = dims.viewBox ?? { x: 0, y: 0, width: dims.width, height: dims.height }
  const rx = Math.max(0, Math.min(1, Number.isFinite(o.x) ? o.x : 0))
  const ry = Math.max(0, Math.min(1, Number.isFinite(o.y) ? o.y : 0))
  const rw = Math.max(0.001, Math.min(1 - rx, Number.isFinite(o.w) ? o.w : 1))
  const rh = Math.max(0.001, Math.min(1 - ry, Number.isFinite(o.h) ? o.h : 1))

  let nx = vb.x + rx * vb.width
  let ny = vb.y + ry * vb.height
  let nw = rw * vb.width
  let nh = rh * vb.height

  const padPct = Math.max(0, Math.min(50, Number.isFinite(o.paddingPercent) ? o.paddingPercent : 0))
  if (padPct > 0) {
    const padX = nw * (padPct / 100)
    const padY = nh * (padPct / 100)
    nx -= padX
    ny -= padY
    nw += padX * 2
    nh += padY * 2
  }

  let t = setRootAttr(text, 'viewBox', `${formatNum(nx, 2)} ${formatNum(ny, 2)} ${formatNum(nw, 2)} ${formatNum(nh, 2)}`)

  if (o.updateSize !== false) {
    if (dims.widthAttr && dims.widthLength && dims.widthLength.unit !== '%') {
      const nextW = dims.widthLength.value * (nw / vb.width)
      t = setRootAttr(t, 'width', `${formatNum(Math.max(1, nextW), 2)}${dims.widthLength.unit}`)
    }
    if (dims.heightAttr && dims.heightLength && dims.heightLength.unit !== '%') {
      const nextH = dims.heightLength.value * (nh / vb.height)
      t = setRootAttr(t, 'height', `${formatNum(Math.max(1, nextH), 2)}${dims.heightLength.unit}`)
    }
  }

  return t
}
