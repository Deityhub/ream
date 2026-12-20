import { describe, expect, test, afterEach } from 'vitest'
import { browserSvgRaster } from './svg-raster.ts'

type Call = { fn: string; args: unknown[] }

function installMockOffscreenCanvas() {
  const calls: Call[] = []
  let fillStyle: unknown = '#000'
  let strokeStyle: unknown = '#000'
  let lineWidth = 1
  let globalAlpha = 1
  let width = 0
  let height = 0

  const orig = (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas
  const makeCtx = () => ({
    get fillStyle() { return fillStyle },
    set fillStyle(v) { fillStyle = v; calls.push({ fn: 'setFillStyle', args: [v] }) },
    get strokeStyle() { return strokeStyle },
    set strokeStyle(v) { strokeStyle = v; calls.push({ fn: 'setStrokeStyle', args: [v] }) },
    get lineWidth() { return lineWidth },
    set lineWidth(v) { lineWidth = v; calls.push({ fn: 'setLineWidth', args: [v] }) },
    get globalAlpha() { return globalAlpha },
    set globalAlpha(v) { globalAlpha = v },
    lineCap: 'butt',
    lineJoin: 'miter',
    miterLimit: 4,
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: () => calls.push({ fn: 'save', args: [] }),
    restore: () => calls.push({ fn: 'restore', args: [] }),
    translate: (x: number, y: number) => calls.push({ fn: 'translate', args: [x, y] }),
    scale: (x: number, y: number) => calls.push({ fn: 'scale', args: [x, y] }),
    rotate: (a: number) => calls.push({ fn: 'rotate', args: [a] }),
    transform: (...args: number[]) => calls.push({ fn: 'transform', args }),
    beginPath: () => calls.push({ fn: 'beginPath', args: [] }),
    closePath: () => calls.push({ fn: 'closePath', args: [] }),
    moveTo: (x: number, y: number) => calls.push({ fn: 'moveTo', args: [x, y] }),
    lineTo: (x: number, y: number) => calls.push({ fn: 'lineTo', args: [x, y] }),
    bezierCurveTo: (...args: number[]) => calls.push({ fn: 'bezierCurveTo', args }),
    quadraticCurveTo: (...args: number[]) => calls.push({ fn: 'quadraticCurveTo', args }),
    rect: (...args: number[]) => calls.push({ fn: 'rect', args }),
    arc: (...args: number[]) => calls.push({ fn: 'arc', args }),
    ellipse: (...args: number[]) => calls.push({ fn: 'ellipse', args }),
    clip: () => calls.push({ fn: 'clip', args: [] }),
    fill: (rule?: string) => calls.push({ fn: 'fill', args: [rule] }),
    stroke: () => calls.push({ fn: 'stroke', args: [] }),
    fillRect: (...args: number[]) => calls.push({ fn: 'fillRect', args }),
    fillText: (...args: unknown[]) => calls.push({ fn: 'fillText', args }),
    strokeText: (...args: unknown[]) => calls.push({ fn: 'strokeText', args }),
    measureText: (s: string) => ({ width: s.length * 8 }),
    setLineDash: (d: number[]) => calls.push({ fn: 'setLineDash', args: [d] }),
    lineDashOffset: 0,
    createLinearGradient: (...args: number[]) => {
      calls.push({ fn: 'createLinearGradient', args })
      return { addColorStop: (o: number, c: string) => calls.push({ fn: 'addColorStop', args: [o, c] }) }
    },
    createRadialGradient: (...args: number[]) => {
      calls.push({ fn: 'createRadialGradient', args })
      return { addColorStop: (o: number, c: string) => calls.push({ fn: 'addColorStop', args: [o, c] }) }
    },
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
  })

  ;(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = class {
    width: number
    height: number
    constructor(w: number, h: number) {
      this.width = w
      this.height = h
      width = w
      height = h
    }
    getContext() {
      return makeCtx()
    }
  }

  return {
    calls,
    size: () => ({ width, height }),
    restore: () => {
      if (orig === undefined) delete (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas
      else (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = orig
    },
  }
}

const enc = (s: string) => new TextEncoder().encode(s)

describe('svg-raster', () => {
  let mock: ReturnType<typeof installMockOffscreenCanvas> | null = null
  afterEach(() => { mock?.restore(); mock = null })

  test('renders QR-code path with lowercase h/v/z and fill-rule evenodd', async () => {
    mock = installMockOffscreenCanvas()
    const qr = '<svg width="528" height="528" viewBox="0 0 33 33"><path fill="#000" fill-rule="evenodd" d="M4 4h7v7H4zM5 5v5h5V5zM6 6h3v3H6z"/></svg>'
    const px = await browserSvgRaster(enc(qr), 1056)
    expect(px.width).toBe(1056)
    expect(px.height).toBe(1056)
    expect(mock.calls.filter((c) => c.fn === 'moveTo')).toEqual([
      { fn: 'moveTo', args: [4, 4] },
      { fn: 'moveTo', args: [5, 5] },
      { fn: 'moveTo', args: [6, 6] },
    ])
    expect(mock.calls.filter((c) => c.fn === 'lineTo').length).toBeGreaterThanOrEqual(9)
    expect(mock.calls.filter((c) => c.fn === 'closePath')).toHaveLength(3)
    expect(mock.calls.find((c) => c.fn === 'fill')).toEqual({ fn: 'fill', args: ['evenodd'] })
  })

  test('inherits fill style through nested <g> elements', async () => {
    mock = installMockOffscreenCanvas()
    const svg = '<svg viewBox="0 0 100 100"><g fill="#123456"><g><rect x="0" y="0" width="20" height="20"/></g></g></svg>'
    await browserSvgRaster(enc(svg), 200)
    expect(mock.calls.some((c) => c.fn === 'setFillStyle' && c.args[0] === '#123456')).toBe(true)
    expect(mock.calls.some((c) => c.fn === 'fill')).toBe(true)
  })

  test('applies CSS <style> rules even without a class attribute', async () => {
    mock = installMockOffscreenCanvas()
    const svg = '<svg viewBox="0 0 100 100"><style>rect { fill: #ff0000; }</style><rect width="50" height="50"/></svg>'
    await browserSvgRaster(enc(svg), 100)
    expect(mock.calls.some((c) => c.fn === 'setFillStyle' && c.args[0] === '#ff0000')).toBe(true)
  })

  test('converts elliptical arc commands (A/a) to cubic bezier curves', async () => {
    mock = installMockOffscreenCanvas()
    const svg = '<svg viewBox="0 0 100 100"><path d="M10 50 A40 40 0 1 1 90 50" stroke="#000" fill="none"/></svg>'
    await browserSvgRaster(enc(svg), 100)
    expect(mock.calls.some((c) => c.fn === 'bezierCurveTo')).toBe(true)
    expect(mock.calls.some((c) => c.fn === 'stroke')).toBe(true)
  })

  test('resolves <defs> linearGradient and <use> references', async () => {
    mock = installMockOffscreenCanvas()
    const svg = '<svg viewBox="0 0 100 100"><defs><linearGradient id="g"><stop offset="0%" stop-color="#f00"/><stop offset="100%" stop-color="#00f"/></linearGradient><rect id="box" width="40" height="40"/></defs><use href="#box" x="10" y="10" fill="url(#g)"/></svg>'
    await browserSvgRaster(enc(svg), 100)
    expect(mock.calls.some((c) => c.fn === 'createLinearGradient')).toBe(true)
    expect(mock.calls.filter((c) => c.fn === 'addColorStop')).toHaveLength(2)
    expect(mock.calls.some((c) => c.fn === 'fill')).toBe(true)
  })

  test('paints solid background before drawing when requested', async () => {
    mock = installMockOffscreenCanvas()
    const svg = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="20"/></svg>'
    await browserSvgRaster(enc(svg), 200, { height: 200, background: '#abcdef' })
    expect(mock.calls[0]).toEqual({ fn: 'setFillStyle', args: ['#abcdef'] })
    expect(mock.calls[1]).toEqual({ fn: 'fillRect', args: [0, 0, 200, 200] })
  })
})
