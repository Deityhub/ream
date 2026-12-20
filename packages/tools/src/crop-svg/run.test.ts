import { describe, expect, test } from 'vitest'
import { UserError, type FileData, type RunContext } from '@ream/core'
import { cropSvgText, run } from './run.ts'

const ctx: RunContext = { progress: () => {} }
const svgFile = (text: string): FileData => ({ name: 'box.svg', type: 'image/svg+xml', bytes: new TextEncoder().encode(text) })

describe('crop-svg', () => {
  test('crops viewBox and updates width/height proportionally', () => {
    const input = '<svg width="200px" height="100px" viewBox="0 0 200 100"><rect width="200" height="100"/></svg>'
    const out = cropSvgText(input, { x: 0.25, y: 0, w: 0.5, h: 0.5, paddingPercent: 0, updateSize: true })
    expect(out).toContain('viewBox="50 0 100 50"')
    expect(out).toContain('width="100px"')
    expect(out).toContain('height="50px"')
  })

  test('synthesizes viewBox if missing and supports single quotes', () => {
    const input = "<svg width='100' height='100'><circle cx='50' cy='50' r='40'/></svg>"
    const out = cropSvgText(input, { x: 0.1, y: 0.2, w: 0.5, h: 0.5, paddingPercent: 0, updateSize: true })
    expect(out).toContain('viewBox="10 20 50 50"')
    expect(out).toContain('width="50"')
    expect(out).toContain('height="50"')
  })

  test('adds padding around crop selection', () => {
    const input = '<svg viewBox="0 0 100 100"/>'
    const out = cropSvgText(input, { x: 0.2, y: 0.2, w: 0.4, h: 0.4, paddingPercent: 10, updateSize: false })
    expect(out).toContain('viewBox="16 16 48 48"')
  })

  test('throws UserError for non-SVG input', async () => {
    await expect(run([svgFile('not svg')], { x: 0, y: 0, w: 1, h: 1, paddingPercent: 0, updateSize: true }, ctx)).rejects.toBeInstanceOf(UserError)
  })
})
