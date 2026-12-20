// Constants and shared types for SVG tools; no engine imports, so panels can use them without pulling in engine code.
import type { OutputMime } from '@ream/image-core'

/** what the browser can open as SVG */
export const SVG_ACCEPT = ['image/svg+xml', '.svg']

/** output formats for convert-svg */
export const SVG_OUTPUT_FORMATS: { mime: OutputMime; ext: string; label: string }[] = [
  { mime: 'image/png', ext: 'png', label: 'PNG' },
  { mime: 'image/jpeg', ext: 'jpg', label: 'JPG' },
  { mime: 'image/webp', ext: 'webp', label: 'WebP' },
]

/** the format a user picked for convert-svg output */
export const svgOutputFormat = (mime: string) => SVG_OUTPUT_FORMATS.find((f) => f.mime === mime) ?? SVG_OUTPUT_FORMATS[0]

/** formats whose files have a quality setting */
export const svgHasQuality = (mime: string) => mime === 'image/jpeg' || mime === 'image/webp'

export const SVG_DEFAULT_QUALITY = 90

/** drawn pixels, the same shape as image-core's ImageBuffer (this package doesn't depend on it) */
export type SvgPixels = { width: number; height: number; data: Uint8ClampedArray }

export type SvgRasterOptions = {
  /** explicit output height (if omitted, computed from aspect ratio and widthPx) */
  height?: number
  /** background CSS color (e.g. '#ffffff') or 'transparent' */
  background?: string
}

/** Draw `svg` (bytes, `image/svg+xml`) `widthPx` wide into pixels. Tools take one as a parameter so their `run` stays free of canvas types; tests pass a fake. */
export type SvgRaster = (svg: Uint8Array, widthPx: number, opts?: SvgRasterOptions) => Promise<SvgPixels>
