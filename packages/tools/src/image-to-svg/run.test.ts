import { describe, expect, test } from 'vitest'
import { createImage } from '@ream/image-core'
import { defaultOptions, vectorizeImage } from './run.ts'

describe('image-to-svg', () => {
  test('traces dark pixels into merged horizontal SVG path runs in mono mode', () => {
    const img = createImage(4, 2)
    // Fill white
    img.data.fill(255)
    // Row 0, cols 1..2 black
    for (const x of [1, 2]) {
      const i = x * 4
      img.data[i] = 0; img.data[i + 1] = 0; img.data[i + 2] = 0; img.data[i + 3] = 255
    }
    const svg = vectorizeImage(img, defaultOptions)
    expect(svg).toContain('viewBox="0 0 4 2"')
    expect(svg).toContain('M1 0h2v1h-2z')
  })

  test('traces multiple colors in color mode', () => {
    const img = createImage(2, 1)
    img.data.set([255, 0, 0, 255, 0, 0, 255, 255])
    const svg = vectorizeImage(img, { ...defaultOptions, mode: 'color', colorStep: 32 })
    expect(svg).toContain('<path fill=')
    expect((svg.match(/<path /g) || []).length).toBe(2)
  })
})
