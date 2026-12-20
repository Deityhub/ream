import { describe, expect, test } from 'vitest'
import { UserError, type FileData, type RunContext } from '@ream/core'
import { defaultOptions, optimizeSvg, run } from './run.ts'

const ctx: RunContext = { progress: () => {} }
const svgFile = (text: string): FileData => ({ name: 'icon.svg', type: 'image/svg+xml', bytes: new TextEncoder().encode(text) })

describe('optimize-svg', () => {
  test('strips comments, metadata, xml decl, editor data and empty groups', () => {
    const input = `<?xml version="1.0"?>
    <!-- generated -->
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 24 24">
      <metadata>secret</metadata>
      <g></g>
      <path inkscape:label="layer" d="M 1.23456 2.98765 L 10.0000 20.5000"/>
    </svg>`
    const out = optimizeSvg(input, defaultOptions)
    expect(out).not.toContain('<?xml')
    expect(out).not.toContain('<!--')
    expect(out).not.toContain('<metadata')
    expect(out).not.toContain('inkscape:')
    expect(out).not.toContain('<g></g>')
    expect(out).toContain('1.23')
    expect(out).toContain('2.99')
    expect(out).toContain('10')
  })

  test('preserves whitespace inside <text> elements', () => {
    const input = '<svg viewBox="0 0 100 30">  <text x="5" y="20">Hello   world</text>  </svg>'
    const out = optimizeSvg(input, defaultOptions)
    expect(out).toContain('<text x="5" y="20">Hello   world</text>')
  })

  test('pretty-prints when enabled', () => {
    const input = '<svg viewBox="0 0 10 10"><g><rect width="5" height="5"/></g></svg>'
    const out = optimizeSvg(input, { ...defaultOptions, pretty: true })
    expect(out).toContain('\n  <g>\n    <rect')
  })

  test('throws UserError for non-SVG input', async () => {
    await expect(run([svgFile('not an svg')], defaultOptions, ctx)).rejects.toBeInstanceOf(UserError)
  })
})
