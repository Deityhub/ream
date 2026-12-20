import { describe, expect, test } from 'vitest'
import { UserError, type FileData, type RunContext } from '@ream/core'
import { defaultOptions, resizeSvgText, run } from './run.ts'

const ctx: RunContext = { progress: () => {} }
const svgFile = (text: string): FileData => ({ name: 'logo.svg', type: 'image/svg+xml', bytes: new TextEncoder().encode(text) })

describe('resize-svg', () => {
  test('scales by percent without touching child element dimensions', () => {
    const input = '<svg width="100" height="50" viewBox="0 0 100 50"><rect width="10" height="10"/></svg>'
    const out = resizeSvgText(input, { ...defaultOptions, mode: 'percent', percent: 200 })
    expect(out).toContain('width="200px"')
    expect(out).toContain('height="100px"')
    expect(out).toContain('<rect width="10" height="10"/>')
  })

  test('adds missing viewBox when ensureViewBox is true', () => {
    const input = '<svg width="100" height="50"><rect width="100" height="50"/></svg>'
    const out = resizeSvgText(input, { ...defaultOptions, mode: 'pixels', width: 200, keepAspect: true })
    expect(out).toContain('viewBox="0 0 100 50"')
    expect(out).toContain('width="200px"')
    expect(out).toContain('height="100px"')
  })

  test('supports height-only resizing with keepAspect', () => {
    const input = '<svg viewBox="0 0 200 100"><rect width="200" height="100"/></svg>'
    const out = resizeSvgText(input, { ...defaultOptions, mode: 'pixels', width: 0, height: 50, keepAspect: true, unit: 'none' })
    expect(out).toContain('width="100"')
    expect(out).toContain('height="50"')
  })

  test('throws UserError for non-SVG input', async () => {
    await expect(run([svgFile('hello')], defaultOptions, ctx)).rejects.toBeInstanceOf(UserError)
  })
})
