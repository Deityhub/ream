import { UserError, type FileData, type RunFn } from '@ream/core'
import type { OutputMime } from '@ream/image-core'
import { encodeFile, outName } from '../image-common.ts'
import { svgOutputFormat, svgHasQuality, SVG_DEFAULT_QUALITY, type SvgPixels, type SvgRaster } from '../svg-common.ts'
import { browserSvgRaster } from '../svg-raster.ts'
import { getSvgDimensions } from '../svg-xml.ts'

export type ConvertSvgSizeMode = 'scale' | 'width' | 'custom'
export type ConvertSvgBgMode = 'transparent' | 'white' | 'black' | 'custom'

export type ConvertSvgOptions = {
  format: OutputMime
  quality: number
  sizeMode: ConvertSvgSizeMode
  scale: number
  width: number
  height: number
  bgMode: ConvertSvgBgMode
  bgColor: string
}

const FALLBACK_WIDTH = 512
const MAX_OUTPUT_PX = 8192

export const run: RunFn<ConvertSvgOptions> = async (
  files,
  options,
  { progress },
  raster: SvgRaster = browserSvgRaster,
): Promise<FileData[]> => {
  const fmt = svgOutputFormat(options.format)
  const q = svgHasQuality(options.format) ? options.quality : SVG_DEFAULT_QUALITY
  const mode = options.sizeMode ?? 'scale'
  const scale = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 1
  const reqW = Number.isFinite(options.width) && options.width > 0 ? Math.round(options.width) : 0
  const reqH = Number.isFinite(options.height) && options.height > 0 ? Math.round(options.height) : 0

  let background: string | undefined
  if (options.bgMode === 'white') background = '#ffffff'
  else if (options.bgMode === 'black') background = '#000000'
  else if (options.bgMode === 'custom') background = options.bgColor || '#ffffff'
  else if (fmt.mime === 'image/jpeg') background = '#ffffff'

  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const svgText = new TextDecoder().decode(f.bytes)
    const dims = getSvgDimensions(svgText, FALLBACK_WIDTH)

    let targetW: number
    let targetH: number | undefined
    const natW = dims?.width ?? FALLBACK_WIDTH
    const natH = dims?.height ?? FALLBACK_WIDTH

    if (mode === 'width' && reqW > 0) {
      targetW = reqW
      targetH = Math.max(1, Math.round(targetW * (natH / (natW || 1))))
    } else if (mode === 'custom' && (reqW > 0 || reqH > 0)) {
      if (reqW > 0 && reqH > 0) {
        targetW = reqW
        targetH = reqH
      } else if (reqW > 0) {
        targetW = reqW
        targetH = Math.max(1, Math.round(targetW * (natH / (natW || 1))))
      } else {
        targetH = reqH
        targetW = Math.max(1, Math.round(targetH * (natW / (natH || 1))))
      }
    } else {
      targetW = Math.max(1, Math.round(natW * scale))
      targetH = Math.max(1, Math.round(natH * scale))
    }

    targetW = Math.max(1, Math.min(MAX_OUTPUT_PX, targetW))
    if (targetH !== undefined) targetH = Math.max(1, Math.min(MAX_OUTPUT_PX, targetH))

    let px: SvgPixels
    try {
      px = await raster(f.bytes, targetW, { height: targetH, background })
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'unknown error'
      throw new UserError(`${f.name}: couldn't read this SVG. (${msg})`)
    }
    outputs.push(await encodeFile(px, fmt, q, outName(f.name, '-converted', fmt)))
    progress((i + 1) / files.length)
  }
  return outputs
}
