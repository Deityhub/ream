import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { findRootSvgTag, formatNum, getSvgDimensions, setRootAttr } from '../svg-xml.ts'

export type RotateSvgOptions = {
  angle: number
  flipH: boolean
  flipV: boolean
}

export const defaultOptions: RotateSvgOptions = {
  angle: 90,
  flipH: false,
  flipV: false,
}

export const run: RunFn<RotateSvgOptions> = async (files, options, { progress }) => {
  const o: RotateSvgOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!getSvgDimensions(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const out = rotateSvgText(text, o)
    outputs.push({
      name: `${baseName(f.name)}-rotated.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(out),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}

export function rotateSvgText(text: string, o: RotateSvgOptions): string {
  const root = findRootSvgTag(text)
  const dims = getSvgDimensions(text, 300)
  if (!root || !dims || root.selfClosing) return text

  const angle = ((Number.isFinite(o.angle) ? o.angle : 0) % 360 + 360) % 360
  const flipH = Boolean(o.flipH)
  const flipV = Boolean(o.flipV)
  if (angle === 0 && !flipH && !flipV) return text

  const vb = dims.viewBox ?? { x: 0, y: 0, width: dims.width, height: dims.height }
  const cx = vb.x + vb.width / 2
  const cy = vb.y + vb.height / 2

  // Compute new bounding box for rotated viewBox
  const rad = (angle * Math.PI) / 180
  const cos = Math.abs(Math.cos(rad))
  const sin = Math.abs(Math.sin(rad))
  const newW = vb.width * cos + vb.height * sin
  const newH = vb.width * sin + vb.height * cos
  const ncx = newW / 2
  const ncy = newH / 2

  const parts: string[] = []
  parts.push(`translate(${formatNum(ncx, 2)} ${formatNum(ncy, 2)})`)
  if (angle !== 0) parts.push(`rotate(${formatNum(angle, 2)})`)
  if (flipH || flipV) parts.push(`scale(${flipH ? -1 : 1} ${flipV ? -1 : 1})`)
  parts.push(`translate(${formatNum(-cx, 2)} ${formatNum(-cy, 2)})`)

  const closeIdx = text.lastIndexOf('</')
  if (closeIdx === -1 || closeIdx < root.end) return text

  const inner = text.slice(root.end, closeIdx)
  const wrapped = `${text.slice(0, root.end)}<g transform="${parts.join(' ')}">${inner}</g>${text.slice(closeIdx)}`

  let out = setRootAttr(wrapped, 'viewBox', `0 0 ${formatNum(newW, 2)} ${formatNum(newH, 2)}`)
  if (dims.widthAttr && dims.heightAttr && dims.widthLength && dims.heightLength) {
    const scaleX = newW / (vb.width || 1)
    const scaleY = newH / (vb.height || 1)
    if (dims.widthLength.unit !== '%') {
      out = setRootAttr(out, 'width', `${formatNum(dims.widthLength.value * scaleX, 2)}${dims.widthLength.unit}`)
    }
    if (dims.heightLength.unit !== '%') {
      out = setRootAttr(out, 'height', `${formatNum(dims.heightLength.value * scaleY, 2)}${dims.heightLength.unit}`)
    }
  }
  return out
}
