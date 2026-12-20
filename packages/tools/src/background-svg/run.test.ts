import { describe, expect, test } from 'vitest'
import { addSvgBackground } from './run.ts'

describe('background-svg', () => {
  test('wraps SVG with a background rect, padding, rounded corners and border', () => {
    const input = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/></svg>'
    const out = addSvgBackground(input, {
      bgColor: '#ffffff',
      paddingPercent: 10,
      radiusPercent: 10,
      borderWidth: 2,
      borderColor: '#000000',
    })
    expect(out).toContain('viewBox="-10 -10 120 120"')
    expect(out).toContain('fill="#ffffff"')
    expect(out).toContain('stroke="#000000" stroke-width="2"')
    expect(out).toContain('rx="12"')
  })
})
