import type { FileData, RunFn } from '@ream/core'
import { resize, type ImageBuffer } from '@ream/image-core'
import { decodeFile } from '../image-common.ts'
import { baseName } from '../names.ts'

export type ImageToSvgOptions = {
  mode: 'mono' | 'color'
  /** brightness threshold for mono mode (0–255) */
  threshold: number
  /** invert dark/light in mono mode */
  invert: boolean
  /** foreground color in mono mode */
  fgColor: string
  /** max traced width/height in grid units (controls detail & file size) */
  maxSize: number
  /** color quantization step per channel in color mode (16–128) */
  colorStep: number
}

export const defaultOptions: ImageToSvgOptions = {
  mode: 'mono',
  threshold: 140,
  invert: false,
  fgColor: '#000000',
  maxSize: 128,
  colorStep: 48,
}

const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`

/**
 * Trace an ImageBuffer into compact run-length-merged vector `<path>` elements.
 * Zero dependencies, fast, and exact for logos, icons, QR codes, and pixel/line art.
 */
export function vectorizeImage(img: ImageBuffer, o: ImageToSvgOptions): string {
  const maxDim = Math.max(8, Math.min(256, Math.round(o.maxSize || 128)))
  let src = img
  if (img.width > maxDim || img.height > maxDim) {
    const scale = maxDim / Math.max(img.width, img.height)
    src = resize(img, Math.max(1, Math.round(img.width * scale)), Math.max(1, Math.round(img.height * scale)))
  }

  const { width, height, data } = src
  const pathsByColor = new Map<string, string[]>()

  const addRun = (color: string, x: number, y: number, len: number) => {
    let list = pathsByColor.get(color)
    if (!list) {
      list = []
      pathsByColor.set(color, list)
    }
    list.push(`M${x} ${y}h${len}v1h-${len}z`)
  }

  if (o.mode === 'mono') {
    const color = o.fgColor || '#000000'
    for (let y = 0; y < height; y++) {
      let runStart = -1
      for (let x = 0; x <= width; x++) {
        let filled = false
        if (x < width) {
          const i = (y * width + x) * 4
          const a = data[i + 3]
          if (a >= 128) {
            const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
            filled = o.invert ? lum >= o.threshold : lum < o.threshold
          }
        }
        if (filled && runStart === -1) runStart = x
        else if (!filled && runStart !== -1) {
          addRun(color, runStart, y, x - runStart)
          runStart = -1
        }
      }
    }
  } else {
    const step = Math.max(16, Math.min(128, Math.round(o.colorStep || 48)))
    const quant = (v: number) => Math.min(255, Math.round(v / step) * step)
    for (let y = 0; y < height; y++) {
      let curColor: string | null = null
      let runStart = 0
      for (let x = 0; x <= width; x++) {
        let nextColor: string | null = null
        if (x < width) {
          const i = (y * width + x) * 4
          if (data[i + 3] >= 128) {
            nextColor = toHex(quant(data[i]), quant(data[i + 1]), quant(data[i + 2]))
          }
        }
        if (nextColor !== curColor) {
          if (curColor !== null) addRun(curColor, runStart, y, x - runStart)
          curColor = nextColor
          runStart = x
        }
      }
    }
  }

  const paths = [...pathsByColor.entries()]
    .map(([fill, segs]) => `  <path fill="${fill}" d="${segs.join('')}"/>`)
    .join('\n')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${img.width}" height="${img.height}" shape-rendering="crispEdges">\n${paths}\n</svg>`
}

export const run: RunFn<ImageToSvgOptions> = async (files, options, { progress }) => {
  const o: ImageToSvgOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const img = await decodeFile(f)
    const svg = vectorizeImage(img, o)
    outputs.push({
      name: `${baseName(f.name)}.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(svg),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}
