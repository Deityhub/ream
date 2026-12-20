import { describe, expect, test } from 'vitest'
import { buildSvgSprite } from './run.ts'

describe('sprite-svg', () => {
  test('combines multiple SVGs into symbol definitions with deduplicated IDs', () => {
    const out = buildSvgSprite(
      [
        { name: 'home.svg', text: '<svg viewBox="0 0 24 24"><path d="M0 0h10"/></svg>' },
        { name: 'home.svg', text: '<svg viewBox="0 0 16 16"><circle r="5"/></svg>' },
      ],
      { prefix: 'ico-', includeUsagePreview: false },
    )
    expect(out).toContain('<symbol id="ico-home" viewBox="0 0 24 24">')
    expect(out).toContain('<symbol id="ico-home-2" viewBox="0 0 16 16">')
  })

  test('renders a preview row when enabled', () => {
    const out = buildSvgSprite(
      [
        { name: 'a.svg', text: '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>' },
        { name: 'b.svg', text: '<svg viewBox="0 0 10 10"><circle r="5"/></svg>' },
      ],
      { prefix: '', includeUsagePreview: true },
    )
    expect(out).toContain('<defs>')
    expect(out).toContain('<use href="#a"')
    expect(out).toContain('<use href="#b"')
  })
})
