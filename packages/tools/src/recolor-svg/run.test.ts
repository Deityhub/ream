import { describe, expect, test } from 'vitest'
import { extractSvgColors, recolorSvgText } from './run.ts'

describe('recolor-svg', () => {
  test('extracts unique colors from attributes and inline styles', () => {
    const svg = '<svg><rect fill="#ff0000"/><circle stroke="#0000ff" style="fill:#ff0000"/></svg>'
    expect(extractSvgColors(svg)).toEqual(['#ff0000', '#0000ff'])
  })

  test('replaces colors in swap mode', () => {
    const svg = '<svg><rect fill="#ff0000"/><circle fill="#00ff00"/></svg>'
    const out = recolorSvgText(svg, { mode: 'replace', singleColor: '#000000', map: { '#ff0000': '#123456' } })
    expect(out).toContain('fill="#123456"')
    expect(out).toContain('fill="#00ff00"')
  })

  test('converts to currentColor, grayscale, and invert', () => {
    const svg = '<svg><rect fill="#ff0000" stroke="none"/></svg>'
    expect(recolorSvgText(svg, { mode: 'currentColor', singleColor: '#000', map: {} })).toContain('fill="currentColor"')
    expect(recolorSvgText(svg, { mode: 'currentColor', singleColor: '#000', map: {} })).toContain('stroke="none"')
    expect(recolorSvgText(svg, { mode: 'invert', singleColor: '#000', map: {} })).toContain('fill="#00ffff"')
    expect(recolorSvgText(svg, { mode: 'grayscale', singleColor: '#000', map: {} })).toContain('fill="#4c4c4c"')
  })
})
