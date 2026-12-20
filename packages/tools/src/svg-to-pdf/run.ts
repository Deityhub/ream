import { UserError, type FileData, type RunFn } from '@ream/core'
import { imagesToPdf, type ImageInput } from '@ream/pdf-core'
import { flattenOnWhite } from '@ream/image-core'
import { baseName } from '../names.ts'
import type { SvgPixels, SvgRaster } from '../svg-common.ts'
import { browserSvgRaster } from '../svg-raster.ts'
import { getSvgDimensions } from '../svg-xml.ts'

export type SvgToPdfOptions = {
  pageSize: 'fit' | 'a4' | 'letter'
  marginPt: number
  scale: number
  background: string
}

export const defaultOptions: SvgToPdfOptions = {
  pageSize: 'a4',
  marginPt: 36,
  scale: 2,
  background: '#ffffff',
}

const PAGE_DIMS: Record<'a4' | 'letter', [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
}

export const run: RunFn<SvgToPdfOptions> = async (
  files,
  options,
  { progress },
  raster: SvgRaster = browserSvgRaster,
): Promise<FileData[]> => {
  const o: SvgToPdfOptions = { ...defaultOptions, ...options }
  const scale = Number.isFinite(o.scale) && o.scale > 0 ? o.scale : 2
  const inputs: ImageInput[] = []

  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    const dims = getSvgDimensions(text, 512)
    if (!dims) throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)

    const targetW = Math.max(1, Math.min(4096, Math.round(dims.width * scale)))
    const targetH = Math.max(1, Math.min(4096, Math.round(dims.height * scale)))

    let px: SvgPixels
    try {
      px = await raster(f.bytes, targetW, { height: targetH, background: o.background || '#ffffff' })
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'unknown error'
      throw new UserError(`${f.name}: couldn't render this SVG. (${msg})`)
    }

    const flat = flattenOnWhite(px)
    inputs.push({ rgba: flat.data, width: flat.width, height: flat.height })
    progress(((i + 1) / files.length) * 0.85)
  }

  const pageSize = o.pageSize === 'fit' ? 'fit' : PAGE_DIMS[o.pageSize]
  const pdfBytes = await imagesToPdf(inputs, {
    size: pageSize,
    orientation: 'auto',
    margin: Math.max(0, o.marginPt || 0),
  })
  progress(1)

  const outName = files.length === 1 ? `${baseName(files[0].name)}.pdf` : 'svgs.pdf'
  return [{ name: outName, type: 'application/pdf', bytes: pdfBytes }]
}
