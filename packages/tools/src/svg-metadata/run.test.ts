import { describe, expect, test } from 'vitest'
import { UserError, type FileData, type RunContext } from '@ream/core'
import { cleanAndEditSvgMetadata, defaultOptions, run } from './run.ts'

const ctx: RunContext = { progress: () => {} }
const svgFile = (text: string): FileData => ({ name: 'card.svg', type: 'image/svg+xml', bytes: new TextEncoder().encode(text) })

describe('svg-metadata', () => {
  test('removes selected metadata elements', () => {
    const input = '<?xml version="1.0"?><!-- c --><svg viewBox="0 0 10 10"><metadata>m</metadata><title>t</title><desc>d</desc><rect width="5" height="5"/></svg>'
    const out = cleanAndEditSvgMetadata(input, {
      ...defaultOptions,
      removeComments: true,
      removeMetadata: true,
      removeTitle: true,
      removeDesc: true,
      removeXmlDecl: true,
    })
    expect(out).not.toContain('<!--')
    expect(out).not.toContain('<metadata')
    expect(out).not.toContain('<title')
    expect(out).not.toContain('<desc')
    expect(out).not.toContain('<?xml')
    expect(out).toContain('<rect width="5" height="5"/>')
  })

  test('inserts and replaces title and desc with proper XML escaping', () => {
    const input = '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'
    const out = cleanAndEditSvgMetadata(input, {
      ...defaultOptions,
      setTitle: 'Logo & Mark',
      setDesc: 'A <simple> icon',
    })
    expect(out).toContain('<title>Logo &amp; Mark</title>')
    expect(out).toContain('<desc>A &lt;simple&gt; icon</desc>')
    const updated = cleanAndEditSvgMetadata(out, {
      ...defaultOptions,
      setTitle: 'New Title',
    })
    expect(updated).toContain('<title>New Title</title>')
    expect(updated).not.toContain('Logo &amp; Mark')
  })

  test('throws UserError for non-SVG input', async () => {
    await expect(run([svgFile('garbage')], defaultOptions, ctx)).rejects.toBeInstanceOf(UserError)
  })
})
