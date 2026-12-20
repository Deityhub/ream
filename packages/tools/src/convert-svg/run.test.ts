import { describe, expect, test, beforeAll } from 'vitest'
import { createImage, ownCodec, setCodec } from '@ream/image-core'
import { UserError, type FileData, type RunContext } from '@ream/core'
import type { SvgPixels, SvgRasterOptions } from '../svg-common.ts'
import { run, type ConvertSvgOptions } from './run.ts'

beforeAll(() => setCodec(ownCodec))

const ctx: RunContext = { progress: () => {} }
const svg = (text: string, name = 'drawing.svg'): FileData => ({
  name,
  type: 'image/svg+xml',
  bytes: new TextEncoder().encode(text),
})

const makeRecordingRaster = () => {
  const calls: { width: number; opts?: SvgRasterOptions }[] = []
  const raster = async (_svg: Uint8Array, width: number, opts?: SvgRasterOptions): Promise<SvgPixels> => {
    calls.push({ width, opts })
    const h = opts?.height ?? 200
    const img = createImage(width, h)
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = 255
      img.data[i + 1] = 0
      img.data[i + 2] = 0
      img.data[i + 3] = 255
    }
    return { width, height: h, data: img.data }
  }
  return { calls, raster }
}

const runWithRaster = run as (
  files: FileData[],
  o: ConvertSvgOptions,
  ctx: RunContext,
  raster: (_svg: Uint8Array, width: number, opts?: SvgRasterOptions) => Promise<SvgPixels>,
) => Promise<FileData[]>

const opts = (o: Partial<ConvertSvgOptions> = {}): ConvertSvgOptions => ({
  format: 'image/png',
  quality: 90,
  sizeMode: 'scale',
  scale: 2,
  width: 1200,
  height: 1200,
  bgMode: 'transparent',
  bgColor: '#ffffff',
  ...o,
})

describe('convert-svg', () => {
  test('rasterizes an SVG to PNG at requested scale', async () => {
    const { calls, raster } = makeRecordingRaster()
    const out = await runWithRaster(
      [svg('<svg viewBox="0 0 100 50"><rect width="100" height="50" fill="red"/></svg>')],
      opts({ scale: 3 }),
      ctx,
      raster,
    )
    expect(out).toHaveLength(1)
    expect(out[0].name).toBe('drawing-converted.png')
    expect(out[0].type).toBe('image/png')
    expect(calls[0]).toEqual({ width: 300, opts: { height: 150, background: undefined } })
  })

  test('supports width mode preserving aspect ratio', async () => {
    const { calls, raster } = makeRecordingRaster()
    await runWithRaster(
      [svg('<svg width="200" height="100" viewBox="0 0 200 100"/>')],
      opts({ sizeMode: 'width', width: 500 }),
      ctx,
      raster,
    )
    expect(calls[0]).toEqual({ width: 500, opts: { height: 250, background: undefined } })
  })

  test('supports custom dimensions and background color', async () => {
    const { calls, raster } = makeRecordingRaster()
    await runWithRaster(
      [svg('<svg viewBox="0 0 100 100"/>')],
      opts({ sizeMode: 'custom', width: 400, height: 300, bgMode: 'custom', bgColor: '#112233' }),
      ctx,
      raster,
    )
    expect(calls[0]).toEqual({ width: 400, opts: { height: 300, background: '#112233' } })
  })

  test('converts to JPG with white background fallback', async () => {
    const { calls, raster } = makeRecordingRaster()
    const jpg = await runWithRaster(
      [svg('<svg viewBox="0 0 10 10"/>')],
      opts({ format: 'image/jpeg', quality: 80, bgMode: 'transparent' }),
      ctx,
      raster,
    )
    expect(jpg[0].type).toBe('image/jpeg')
    expect(jpg[0].name).toBe('drawing-converted.jpg')
    expect(calls[0].opts?.background).toBe('#ffffff')
  })

  test('a malformed SVG throws a UserError, not a crash', async () => {
    const badRaster = async () => { throw new Error('decode failed') }
    await expect(runWithRaster([{ name: 'bad.svg', type: 'image/svg+xml', bytes: new Uint8Array([1, 2, 3]) }], opts(), ctx, badRaster)).rejects.toBeInstanceOf(UserError)
  })

  test('handles several files at once', async () => {
    const { raster } = makeRecordingRaster()
    const out = await runWithRaster(
      [svg('<svg viewBox="0 0 10 10"/>', 'a.svg'), svg('<svg viewBox="0 0 20 20"/>', 'b.svg')],
      opts(),
      ctx,
      raster,
    )
    expect(out).toHaveLength(2)
    expect(out[0].name).toBe('a-converted.png')
    expect(out[1].name).toBe('b-converted.png')
  })
})
