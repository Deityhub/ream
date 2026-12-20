import { describe, expect, test } from 'vitest'
import { findSvgNode, getSvgDimensions, inspectSvg, parseLength, parseSvgTree, parseViewBoxAttr, setRootAttr } from './svg-xml.ts'

describe('svg-xml', () => {
  test('parses nested same-name <g> elements accurately', () => {
    const xml = '<svg viewBox="0 0 100 100"><g id="outer"><g id="inner"><rect width="10" height="10"/></g><circle r="5"/></g></svg>'
    const svg = findSvgNode(parseSvgTree(xml))
    expect(svg).not.toBeNull()
    expect(svg!.children).toHaveLength(1)
    expect(svg!.children[0].attrs['id']).toBe('outer')
    expect(svg!.children[0].children).toHaveLength(2)
    expect(svg!.children[0].children[0].attrs['id']).toBe('inner')
    expect(svg!.children[0].children[1].tagName).toBe('circle')
  })

  test('decodes entities and handles single-quoted attributes', () => {
    const xml = "<svg viewBox='0 0 50 50'><title>Tom &amp; Jerry &lt;3&gt;</title></svg>"
    const info = inspectSvg(xml)
    expect(info?.viewBox).toBe('0 0 50 50')
    expect(info?.title).toBe('Tom & Jerry <3>')
  })

  test('setRootAttr modifies only root <svg> and never child elements', () => {
    const xml = '<svg viewBox="0 0 100 100"><rect width="10" height="20"/></svg>'
    const out = setRootAttr(xml, 'width', '500')
    expect(out).toContain('<svg viewBox="0 0 100 100" width="500">')
    expect(out).toContain('<rect width="10" height="20"/>')
  })

  test('getSvgDimensions ignores child element width/height', () => {
    const xml = '<svg viewBox="0 0 200 100"><rect width="10" height="20"/></svg>'
    const dims = getSvgDimensions(xml)
    expect(dims?.width).toBe(200)
    expect(dims?.height).toBe(100)
  })

  test('parseLength converts CSS physical units', () => {
    expect(parseLength('100px')?.px).toBe(100)
    expect(parseLength('72pt')?.px).toBeCloseTo(96, 1)
    expect(parseLength('1in')?.px).toBe(96)
    expect(parseLength('50%', 200)?.px).toBe(100)
    expect(parseViewBoxAttr('10, -5 100 200')).toEqual({ x: 10, y: -5, width: 100, height: 200 })
  })

  test('inspectSvg reports accurate counts and flags', () => {
    const xml = '<?xml version="1.0"?><!-- hi --><svg width="24" height="24" viewBox="0 0 24 24" inkscape:version="1.2"><defs><linearGradient id="g"><stop stop-color="#f00"/></linearGradient></defs><path d="M0 0h10" fill="#000"/><circle r="5" stroke="#fff"/></svg>'
    const info = inspectSvg(xml)
    expect(info?.elementCount).toBe(6)
    expect(info?.pathCount).toBe(1)
    expect(info?.hasComments).toBe(true)
    expect(info?.hasEditorData).toBe(true)
    expect(info?.hasXmlDecl).toBe(true)
    expect(info?.hasDefs).toBe(true)
    expect(info?.uniqueColors).toBe(3)
  })
})
