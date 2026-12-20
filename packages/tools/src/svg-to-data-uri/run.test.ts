import { describe, expect, test } from 'vitest'
import { encodeSvgDataUri } from './run.ts'

describe('svg-to-data-uri', () => {
  const sample = '<!-- c --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'

  test('encodes URL-encoded Data URI and optimizes first', () => {
    const out = encodeSvgDataUri(sample, { format: 'uri', optimizeFirst: true })
    expect(out.startsWith('data:image/svg+xml,')).toBe(true)
    expect(out).not.toContain('<!--')
  })

  test('encodes Base64 Data URI', () => {
    const out = encodeSvgDataUri(sample, { format: 'base64', optimizeFirst: true })
    expect(out.startsWith('data:image/svg+xml;base64,')).toBe(true)
  })

  test('wraps as CSS background-image and HTML img tag', () => {
    expect(encodeSvgDataUri(sample, { format: 'css', optimizeFirst: true })).toMatch(/^background-image: url\("data:image\/svg\+xml,/)
    expect(encodeSvgDataUri(sample, { format: 'img', optimizeFirst: true }, 'icon')).toMatch(/^<img src="data:image\/svg\+xml,.*alt="icon" \/>$/)
  })
})
