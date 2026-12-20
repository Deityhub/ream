import { describe, expect, test } from 'vitest'
import { UserError, type FileData, type RunContext } from '@ream/core'
import { defaultOptions, rotateSvgText, run } from './run.ts'

const ctx: RunContext = { progress: () => {} }
const svgFile = (text: string): FileData => ({ name: 'arrow.svg', type: 'image/svg+xml', bytes: new TextEncoder().encode(text) })

describe('rotate-svg', () => {
  test('rotates 90 degrees and swaps viewBox/size', () => {
    const input = '<svg width="200px" height="100px" viewBox="0 0 200 100"><rect width="200" height="100"/></svg>'
    const out = rotateSvgText(input, { angle: 90, flipH: false, flipV: false })
    expect(out).toContain('viewBox="0 0 100 200"')
    expect(out).toContain('width="100px"')
    expect(out).toContain('height="200px"')
    expect(out).toContain('rotate(90)')
  })

  test('applies horizontal and vertical flips', () => {
    const input = '<svg viewBox="0 0 100 100"><path d="M0 0h50"/></svg>'
    const out = rotateSvgText(input, { angle: 0, flipH: true, flipV: true })
    expect(out).toContain('scale(-1 -1)')
  })

  test('throws UserError on invalid SVG', async () => {
    await expect(run([svgFile('not svg')], defaultOptions, ctx)).rejects.toBeInstanceOf(UserError)
  })
})
