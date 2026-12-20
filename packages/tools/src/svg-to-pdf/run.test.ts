import { describe, expect, test } from 'vitest'
import { createImage } from '@ream/image-core'
import type { FileData, RunContext } from '@ream/core'
import type { SvgPixels, SvgRasterOptions } from '../svg-common.ts'
import { defaultOptions, run, type SvgToPdfOptions } from './run.ts'

const ctx: RunContext = { progress: () => {} }
const svgFile = (text: string, name = 'icon.svg'): FileData => ({
  name,
  type: 'image/svg+xml',
  bytes: new TextEncoder().encode(text),
})

const fakeRaster = async (_svg: Uint8Array, w: number, opts?: SvgRasterOptions): Promise<SvgPixels> => {
  const h = opts?.height ?? w
  const img = createImage(w, h)
  img.data.fill(200)
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255
  return { width: w, height: h, data: img.data }
}

const runWith = run as (files: FileData[], o: SvgToPdfOptions, ctx: RunContext, r: typeof fakeRaster) => Promise<FileData[]>

describe('svg-to-pdf', () => {
  test('creates a PDF from one or more SVGs', async () => {
    const out = await runWith(
      [svgFile('<svg viewBox="0 0 100 100"><rect width="100" height="100"/></svg>', 'one.svg')],
      { ...defaultOptions, scale: 1 },
      ctx,
      fakeRaster,
    )
    expect(out).toHaveLength(1)
    expect(out[0].name).toBe('one.pdf')
    expect(out[0].type).toBe('application/pdf')
    expect(new TextDecoder().decode(out[0].bytes.subarray(0, 5))).toBe('%PDF-')
  })
})
