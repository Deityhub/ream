import { describe, expect, test } from 'vitest'
import { inlineSvgStyles } from './run.ts'

describe('inline-styles-svg', () => {
  test('inlines CSS rules as presentation attributes and strips style/class', () => {
    const svg = '<svg viewBox="0 0 10 10"><style>.hot { fill: #ff0000; stroke: #000; }</style><rect class="hot" width="10" height="10"/></svg>'
    const out = inlineSvgStyles(svg, { mode: 'attrs', removeStyleTag: true, removeClasses: true })
    expect(out).not.toContain('<style>')
    expect(out).not.toContain('class=')
    expect(out).toContain('fill="#ff0000"')
    expect(out).toContain('stroke="#000"')
  })

  test('inlines CSS rules into style attribute without overriding existing inline style', () => {
    const svg = '<svg><style>rect { fill: #f00; stroke: #000; }</style><rect style="fill:#0f0" width="5" height="5"/></svg>'
    const out = inlineSvgStyles(svg, { mode: 'style', removeStyleTag: true, removeClasses: false })
    expect(out).toContain('style="fill:#0f0;stroke:#000"')
  })
})
