import type { SvgPixels, SvgRaster, SvgRasterOptions } from './svg-common.ts'
import {
  collectText,
  findSvgNode,
  parseLength,
  parseSvgTree,
  parseViewBoxAttr,
  type SvgNode,
} from './svg-xml.ts'

// Maximum canvas dimension to protect against runaway memory allocation
const MAX_DIM = 8192

interface CssRule {
  selector: string
  specificity: number
  order: number
  props: Record<string, string>
}

interface InheritedStyle {
  fill: string
  fillOpacity: number
  fillRule: 'nonzero' | 'evenodd'
  stroke: string
  strokeOpacity: number
  strokeWidth: number
  strokeLinecap: CanvasLineCap
  strokeLinejoin: CanvasLineJoin
  strokeMiterlimit: number
  strokeDasharray: number[]
  strokeDashoffset: number
  opacity: number
  color: string
  fontFamily: string
  fontSize: number
  fontWeight: string
  fontStyle: string
  textAnchor: 'start' | 'middle' | 'end'
  dominantBaseline: string
  display: string
  visibility: string
}

const DEFAULT_STYLE: InheritedStyle = {
  fill: '#000000',
  fillOpacity: 1,
  fillRule: 'nonzero',
  stroke: 'none',
  strokeOpacity: 1,
  strokeWidth: 1,
  strokeLinecap: 'butt',
  strokeLinejoin: 'miter',
  strokeMiterlimit: 4,
  strokeDasharray: [],
  strokeDashoffset: 0,
  opacity: 1,
  color: '#000000',
  fontFamily: 'sans-serif',
  fontSize: 16,
  fontWeight: 'normal',
  fontStyle: 'normal',
  textAnchor: 'start',
  dominantBaseline: 'alphabetic',
  display: 'inline',
  visibility: 'visible',
}

interface RenderContext {
  defs: Map<string, SvgNode>
  rules: CssRule[]
  viewBox: { x: number; y: number; width: number; height: number }
  images: Map<string, ImageBitmap>
  useDepth: number
}

/**
 * Worker-safe SVG rasterizer built on `svg-xml.ts` and `OffscreenCanvas`.
 * Handles paths (including arcs & relative commands), CSS style blocks, inheritance,
 * gradients, clipPaths, `<use>`, `<symbol>`, transforms, rounded rects, `<text>`/`<tspan>`,
 * and embedded data-URI `<image>` elements.
 */
export const browserSvgRaster: SvgRaster = async (svg, widthPx, opts?: SvgRasterOptions): Promise<SvgPixels> => {
  const svgText = new TextDecoder().decode(svg)
  const nodes = parseSvgTree(svgText)
  const svgNode = findSvgNode(nodes)
  if (!svgNode) throw new Error('no SVG root element')

  const rules = collectStyleRules(svgNode)
  const defs = new Map<string, SvgNode>()
  collectDefs(svgNode, defs)

  // Determine natural dimensions and viewBox
  const rawVb = parseViewBoxAttr(svgNode.attrs['viewBox'])
  const rawW = parseLength(svgNode.attrs['width'], rawVb?.width ?? widthPx)
  const rawH = parseLength(svgNode.attrs['height'], rawVb?.height ?? widthPx)
  const natW = (rawW && rawW.unit !== '%' && rawW.px > 0 ? rawW.px : null) ?? rawVb?.width ?? widthPx
  const natH = (rawH && rawH.unit !== '%' && rawH.px > 0 ? rawH.px : null) ?? (rawVb ? natW * (rawVb.height / rawVb.width) : natW)
  const viewBox = rawVb ?? { x: 0, y: 0, width: natW, height: natH }

  // Target canvas size respects explicit width/height request
  const targetW = Math.max(1, Math.min(MAX_DIM, Math.round(widthPx > 0 ? widthPx : natW)))
  const targetH = Math.max(
    1,
    Math.min(
      MAX_DIM,
      Math.round(opts?.height && opts.height > 0 ? opts.height : targetW * (natH / (natW || 1))),
    ),
  )

  // Pre-decode any embedded data-URI <image> elements (createImageBitmap works in Web Workers)
  const images = new Map<string, ImageBitmap>()
  if (typeof createImageBitmap === 'function') {
    await preloadDataImages(svgNode, images)
  }

  const canvas = new OffscreenCanvas(targetW, targetH)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('could not create 2D canvas context')

  try {
    if (opts?.background && opts.background !== 'transparent') {
      ctx.fillStyle = opts.background
      ctx.fillRect(0, 0, targetW, targetH)
    }

    // Apply preserveAspectRatio mapping from viewBox to canvas
    const par = parsePreserveAspectRatio(svgNode.attrs['preserveAspectRatio'])
    const transform = viewBoxTransform(viewBox, targetW, targetH, par)

    const rctx: RenderContext = { defs, rules, viewBox, images, useDepth: 0 }

    ctx.save()
    if (transform.clip) {
      ctx.beginPath()
      ctx.rect(0, 0, targetW, targetH)
      ctx.clip()
    }
    ctx.translate(transform.tx, transform.ty)
    ctx.scale(transform.sx, transform.sy)
    ctx.translate(-viewBox.x, -viewBox.y)

    const rootStyle = resolveStyle(svgNode, DEFAULT_STYLE, rules)
    if (rootStyle.display !== 'none') {
      if (rootStyle.opacity < 1) ctx.globalAlpha *= rootStyle.opacity
      drawChildren(ctx, svgNode.children, rootStyle, rctx)
    }
    ctx.restore()

    return {
      width: targetW,
      height: targetH,
      data: ctx.getImageData(0, 0, targetW, targetH).data,
    }
  } finally {
    for (const bmp of images.values()) bmp.close()
  }
}

function collectDefs(node: SvgNode, defs: Map<string, SvgNode>): void {
  const id = node.attrs['id']
  if (id) defs.set(id, node)
  for (const child of node.children) collectDefs(child, defs)
}

async function preloadDataImages(node: SvgNode, images: Map<string, ImageBitmap>): Promise<void> {
  if (node.tagName === 'image') {
    const href = node.attrs['href'] || node.attrs['xlink:href']
    if (href && href.startsWith('data:') && !images.has(href)) {
      try {
        const res = await fetch(href)
        const blob = await res.blob()
        const bmp = await createImageBitmap(blob)
        images.set(href, bmp)
      } catch {
        // Ignore un-decodable embedded image
      }
    }
  }
  for (const child of node.children) await preloadDataImages(child, images)
}

type PAR = { align: string; meetOrSlice: 'meet' | 'slice' }

function parsePreserveAspectRatio(val: string | undefined): PAR {
  if (!val) return { align: 'xMidYMid', meetOrSlice: 'meet' }
  const parts = val.trim().split(/\s+/).filter((p) => p !== 'defer')
  const align = parts[0] || 'xMidYMid'
  const meetOrSlice = parts[1] === 'slice' ? 'slice' : 'meet'
  return { align, meetOrSlice }
}

function viewBoxTransform(
  vb: { x: number; y: number; width: number; height: number },
  canvasW: number,
  canvasH: number,
  par: PAR,
): { sx: number; sy: number; tx: number; ty: number; clip: boolean } {
  const rawSx = canvasW / (vb.width || 1)
  const rawSy = canvasH / (vb.height || 1)
  if (par.align === 'none') {
    return { sx: rawSx, sy: rawSy, tx: 0, ty: 0, clip: false }
  }
  const s = par.meetOrSlice === 'slice' ? Math.max(rawSx, rawSy) : Math.min(rawSx, rawSy)
  const drawW = vb.width * s
  const drawH = vb.height * s
  let tx = 0
  let ty = 0
  if (par.align.includes('xMid')) tx = (canvasW - drawW) / 2
  else if (par.align.includes('xMax')) tx = canvasW - drawW
  if (par.align.includes('YMid')) ty = (canvasH - drawH) / 2
  else if (par.align.includes('YMax')) ty = canvasH - drawH
  return { sx: s, sy: s, tx, ty, clip: par.meetOrSlice === 'slice' }
}

function collectStyleRules(root: SvgNode): CssRule[] {
  const rules: CssRule[] = []
  let order = 0
  const walk = (n: SvgNode) => {
    if (n.tagName === 'style') {
      const css = collectText(n)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/@import[^;]*;/g, '')
        .replace(/@media[^{]*\{([\s\S]*?)\}/g, '')
      const ruleRe = /([^{}]+)\{([^}]*)\}/g
      let m: RegExpExecArray | null
      while ((m = ruleRe.exec(css)) !== null) {
        const props = parseStyleString(m[2])
        const selectors = m[1].split(',').map((s) => s.trim()).filter(Boolean)
        for (const selector of selectors) {
          rules.push({
            selector,
            specificity: selectorSpecificity(selector),
            order: order++,
            props,
          })
        }
      }
    }
    for (const c of n.children) walk(c)
  }
  walk(root)
  rules.sort((a, b) => a.specificity - b.specificity || a.order - b.order)
  return rules
}

function selectorSpecificity(sel: string): number {
  let score = 0
  if (sel.includes('#')) score += (sel.match(/#[a-zA-Z0-9_-]+/g) || []).length * 100
  if (sel.includes('.')) score += (sel.match(/\.[a-zA-Z0-9_-]+/g) || []).length * 10
  const stripped = sel.replace(/#[a-zA-Z0-9_-]+|\.[a-zA-Z0-9_-]+|\[[^\]]*\]/g, '').trim()
  if (stripped && stripped !== '*') score += 1
  return score
}

function selectorMatches(sel: string, node: SvgNode): boolean {
  const s = sel.trim()
  if (!s) return false
  // Handle simple descendant selectors by matching only the rightmost compound selector
  const parts = s.split(/\s+/)
  const last = parts[parts.length - 1]
  if (last === '*') return true

  // Match optional tag name, #id, .class segments
  const tagMatch = /^[a-zA-Z][a-zA-Z0-9_-]*/.exec(last)
  if (tagMatch && tagMatch[0].toLowerCase() !== node.tagName) return false

  const idMatches = last.match(/#[a-zA-Z0-9_-]+/g)
  if (idMatches) {
    const nodeId = node.attrs['id']
    if (!nodeId || !idMatches.every((m) => m.slice(1) === nodeId)) return false
  }

  const classMatches = last.match(/\.[a-zA-Z0-9_-]+/g)
  if (classMatches) {
    const nodeClasses = (node.attrs['class'] || '').split(/\s+/).filter(Boolean)
    if (!classMatches.every((m) => nodeClasses.includes(m.slice(1)))) return false
  }

  return Boolean(tagMatch || idMatches || classMatches)
}

function parseStyleString(style: string): Record<string, string> {
  const props: Record<string, string> = {}
  for (const decl of style.split(';')) {
    const colon = decl.indexOf(':')
    if (colon === -1) continue
    const key = decl.slice(0, colon).trim().toLowerCase()
    const val = decl.slice(colon + 1).replace(/!important/i, '').trim()
    if (key) props[key] = val
  }
  return props
}

const PRESENTATION_ATTRS = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-opacity',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'color',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
  'dominant-baseline',
  'display',
  'visibility',
]

function resolveStyle(node: SvgNode, parent: InheritedStyle, rules: CssRule[]): InheritedStyle {
  const merged: Record<string, string> = {}

  // 1. Presentation attributes (lowest author specificity)
  for (const k of PRESENTATION_ATTRS) {
    const v = node.attrs[k]
    if (v !== undefined) merged[k] = v.trim()
  }

  // 2. Matching <style> rules (sorted by specificity then order)
  for (const rule of rules) {
    if (selectorMatches(rule.selector, node)) {
      Object.assign(merged, rule.props)
    }
  }

  // 3. Inline style attribute (highest specificity)
  if (node.attrs['style']) {
    Object.assign(merged, parseStyleString(node.attrs['style']))
  }

  const next: InheritedStyle = { ...parent, opacity: 1 }

  // Non-inherited properties
  if (merged['opacity'] !== undefined) {
    const op = Number(merged['opacity'])
    if (Number.isFinite(op)) next.opacity = clamp01(op)
  }
  if (merged['display'] !== undefined) next.display = merged['display'].toLowerCase()

  // Inherited properties
  if (merged['color'] !== undefined && merged['color'] !== 'inherit') {
    next.color = merged['color']
  }
  if (merged['visibility'] !== undefined && merged['visibility'] !== 'inherit') {
    next.visibility = merged['visibility'].toLowerCase()
  }
  if (merged['fill'] !== undefined && merged['fill'] !== 'inherit') {
    next.fill = merged['fill']
  }
  if (merged['fill-opacity'] !== undefined && merged['fill-opacity'] !== 'inherit') {
    const n = Number(merged['fill-opacity'])
    if (Number.isFinite(n)) next.fillOpacity = clamp01(n)
  }
  if (merged['fill-rule'] !== undefined && merged['fill-rule'] !== 'inherit') {
    next.fillRule = merged['fill-rule'].toLowerCase() === 'evenodd' ? 'evenodd' : 'nonzero'
  }
  if (merged['stroke'] !== undefined && merged['stroke'] !== 'inherit') {
    next.stroke = merged['stroke']
  }
  if (merged['stroke-opacity'] !== undefined && merged['stroke-opacity'] !== 'inherit') {
    const n = Number(merged['stroke-opacity'])
    if (Number.isFinite(n)) next.strokeOpacity = clamp01(n)
  }
  if (merged['stroke-width'] !== undefined && merged['stroke-width'] !== 'inherit') {
    const len = parseLength(merged['stroke-width'])
    if (len && Number.isFinite(len.px)) next.strokeWidth = Math.max(0, len.px)
  }
  if (merged['stroke-linecap'] !== undefined && merged['stroke-linecap'] !== 'inherit') {
    const cap = merged['stroke-linecap'].toLowerCase()
    if (cap === 'butt' || cap === 'round' || cap === 'square') next.strokeLinecap = cap
  }
  if (merged['stroke-linejoin'] !== undefined && merged['stroke-linejoin'] !== 'inherit') {
    const join = merged['stroke-linejoin'].toLowerCase()
    if (join === 'miter' || join === 'round' || join === 'bevel') next.strokeLinejoin = join
  }
  if (merged['stroke-miterlimit'] !== undefined && merged['stroke-miterlimit'] !== 'inherit') {
    const n = Number(merged['stroke-miterlimit'])
    if (Number.isFinite(n) && n >= 1) next.strokeMiterlimit = n
  }
  if (merged['stroke-dasharray'] !== undefined && merged['stroke-dasharray'] !== 'inherit') {
    const da = merged['stroke-dasharray'].trim().toLowerCase()
    if (da === 'none') {
      next.strokeDasharray = []
    } else {
      const nums = da.split(/[\s,]+/).map((s) => parseLength(s)?.px ?? Number(s)).filter((n) => Number.isFinite(n) && n >= 0)
      next.strokeDasharray = nums
    }
  }
  if (merged['stroke-dashoffset'] !== undefined && merged['stroke-dashoffset'] !== 'inherit') {
    const len = parseLength(merged['stroke-dashoffset'])
    if (len && Number.isFinite(len.px)) next.strokeDashoffset = len.px
  }
  if (merged['font-family'] !== undefined && merged['font-family'] !== 'inherit') {
    next.fontFamily = merged['font-family']
  }
  if (merged['font-size'] !== undefined && merged['font-size'] !== 'inherit') {
    const len = parseLength(merged['font-size'], parent.fontSize)
    if (len && len.px > 0) next.fontSize = len.px
  }
  if (merged['font-weight'] !== undefined && merged['font-weight'] !== 'inherit') {
    next.fontWeight = merged['font-weight']
  }
  if (merged['font-style'] !== undefined && merged['font-style'] !== 'inherit') {
    next.fontStyle = merged['font-style']
  }
  if (merged['text-anchor'] !== undefined && merged['text-anchor'] !== 'inherit') {
    const a = merged['text-anchor'].toLowerCase()
    if (a === 'start' || a === 'middle' || a === 'end') next.textAnchor = a
  }
  if (merged['dominant-baseline'] !== undefined && merged['dominant-baseline'] !== 'inherit') {
    next.dominantBaseline = merged['dominant-baseline'].toLowerCase()
  }

  return next
}

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n
}

function resolvePaint(
  ctx: OffscreenCanvasRenderingContext2D,
  paint: string,
  currentColor: string,
  bbox: { x: number; y: number; width: number; height: number },
  rctx: RenderContext,
): string | CanvasGradient | null {
  const p = paint.trim()
  if (!p || p.toLowerCase() === 'none') return null
  if (p.toLowerCase() === 'currentcolor') return normalizeColor(currentColor)

  const urlMatch = /^url\(\s*#([^)\s'"]+)\s*\)/i.exec(p)
  if (urlMatch) {
    const def = rctx.defs.get(urlMatch[1])
    if (def && (def.tagName === 'lineargradient' || def.tagName === 'radialgradient')) {
      const grad = buildGradient(ctx, def, bbox, rctx, currentColor)
      if (grad) return grad
    }
    return null
  }
  return normalizeColor(p)
}

function buildGradient(
  ctx: OffscreenCanvasRenderingContext2D,
  node: SvgNode,
  bbox: { x: number; y: number; width: number; height: number },
  rctx: RenderContext,
  currentColor: string,
): CanvasGradient | null {
  // Follow xlink:href / href inheritance chain
  const chain: SvgNode[] = [node]
  let cur = node
  let guard = 0
  while (guard++ < 8) {
    const ref = cur.attrs['href'] || cur.attrs['xlink:href']
    if (!ref || !ref.startsWith('#')) break
    const target = rctx.defs.get(ref.slice(1))
    if (!target || chain.includes(target)) break
    chain.push(target)
    cur = target
  }

  const getAttr = (k: string): string | undefined => {
    for (const c of chain) {
      if (c.attrs[k] !== undefined) return c.attrs[k]
    }
    return undefined
  }

  const stopsNode = chain.find((c) => c.children.some((ch) => ch.tagName === 'stop'))
  if (!stopsNode) return null

  const units = getAttr('gradientUnits') || 'objectBoundingBox'
  const isObj = units === 'objectBoundingBox'
  const bx = isObj ? bbox.x : 0
  const by = isObj ? bbox.y : 0
  const bw = isObj ? bbox.width : 1
  const bh = isObj ? bbox.height : 1

  const coord = (v: string | undefined, def: string, base: number, origin: number): number => {
    const s = (v ?? def).trim()
    if (s.endsWith('%')) {
      const pct = Number(s.slice(0, -1))
      return origin + (Number.isFinite(pct) ? (pct / 100) * base : 0)
    }
    const n = Number(s)
    return origin + (Number.isFinite(n) ? (isObj ? n * base : n) : 0)
  }

  let grad: CanvasGradient
  if (node.tagName === 'lineargradient') {
    const x1 = coord(getAttr('x1'), '0%', bw, bx)
    const y1 = coord(getAttr('y1'), '0%', bh, by)
    const x2 = coord(getAttr('x2'), '100%', bw, bx)
    const y2 = coord(getAttr('y2'), '0%', bh, by)
    grad = ctx.createLinearGradient(x1, y1, x2, y2)
  } else {
    const cx = coord(getAttr('cx'), '50%', bw, bx)
    const cy = coord(getAttr('cy'), '50%', bh, by)
    const rRaw = getAttr('r') ?? '50%'
    const r = rRaw.trim().endsWith('%')
      ? (Number(rRaw.trim().slice(0, -1)) / 100) * Math.max(bw, bh)
      : (isObj ? Number(rRaw) * Math.max(bw, bh) : Number(rRaw))
    const fx = getAttr('fx') !== undefined ? coord(getAttr('fx'), '50%', bw, bx) : cx
    const fy = getAttr('fy') !== undefined ? coord(getAttr('fy'), '50%', bh, by) : cy
    grad = ctx.createRadialGradient(fx, fy, 0, cx, cy, Math.max(0.0001, r || 1))
  }

  for (const stop of stopsNode.children) {
    if (stop.tagName !== 'stop') continue
    const offRaw = (stop.attrs['offset'] || '0').trim()
    const offset = clamp01(offRaw.endsWith('%') ? Number(offRaw.slice(0, -1)) / 100 : Number(offRaw) || 0)
    const inline = stop.attrs['style'] ? parseStyleString(stop.attrs['style']) : {}
    const stopColor = inline['stop-color'] ?? stop.attrs['stop-color'] ?? '#000000'
    const stopOpacityRaw = inline['stop-opacity'] ?? stop.attrs['stop-opacity']
    const stopOpacity = stopOpacityRaw !== undefined ? clamp01(Number(stopOpacityRaw)) : 1
    const color = applyOpacityToColor(
      stopColor.toLowerCase() === 'currentcolor' ? currentColor : stopColor,
      stopOpacity,
    )
    try {
      grad.addColorStop(offset, color)
    } catch {
      grad.addColorStop(offset, '#000000')
    }
  }
  return grad
}

function applyOpacityToColor(color: string, opacity: number): string {
  const c = normalizeColor(color)
  if (opacity >= 1) return c
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c)
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split('').map((x) => x + x).join('') : hex[1]
    const r = parseInt(h.slice(0, 2), 16)
    const g = parseInt(h.slice(2, 4), 16)
    const b = parseInt(h.slice(4, 6), 16)
    return `rgba(${r},${g},${b},${opacity})`
  }
  const rgb = /^rgb\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/i.exec(c)
  if (rgb) return `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${opacity})`
  return c
}

function normalizeColor(c: string): string {
  const s = c.trim()
  if (!s) return '#000000'
  // #rrggbbaa or #rgba
  if (s.startsWith('#')) {
    if (s.length === 9) {
      const r = parseInt(s.slice(1, 3), 16)
      const g = parseInt(s.slice(3, 5), 16)
      const b = parseInt(s.slice(5, 7), 16)
      const a = parseInt(s.slice(7, 9), 16) / 255
      return `rgba(${r},${g},${b},${a.toFixed(3)})`
    }
    if (s.length === 5) {
      const r = parseInt(s[1] + s[1], 16)
      const g = parseInt(s[2] + s[2], 16)
      const b = parseInt(s[3] + s[3], 16)
      const a = parseInt(s[4] + s[4], 16) / 255
      return `rgba(${r},${g},${b},${a.toFixed(3)})`
    }
    return s
  }
  return s
}

function drawChildren(
  ctx: OffscreenCanvasRenderingContext2D,
  nodes: SvgNode[],
  parentStyle: InheritedStyle,
  rctx: RenderContext,
): void {
  for (const node of nodes) drawNode(ctx, node, parentStyle, rctx)
}

function drawNode(
  ctx: OffscreenCanvasRenderingContext2D,
  node: SvgNode,
  parentStyle: InheritedStyle,
  rctx: RenderContext,
): void {
  const tag = node.tagName
  if (
    tag === 'defs' ||
    tag === 'style' ||
    tag === 'title' ||
    tag === 'desc' ||
    tag === 'metadata' ||
    tag === 'clippath' ||
    tag === 'mask' ||
    tag === 'lineargradient' ||
    tag === 'radialgradient' ||
    tag === 'pattern' ||
    tag === 'symbol' ||
    tag === 'script'
  ) {
    return
  }

  const style = resolveStyle(node, parentStyle, rctx.rules)
  if (style.display === 'none') return

  ctx.save()
  if (style.opacity < 1) ctx.globalAlpha *= style.opacity
  applyTransform(ctx, node.attrs['transform'])
  applyClipPath(ctx, node.attrs['clip-path'], rctx)

  if (tag === 'g' || tag === 'a' || tag === 'svg') {
    if (tag === 'svg') {
      const x = parseLength(node.attrs['x'])?.px ?? 0
      const y = parseLength(node.attrs['y'])?.px ?? 0
      if (x || y) ctx.translate(x, y)
      const nw = parseLength(node.attrs['width'])?.px
      const nh = parseLength(node.attrs['height'])?.px
      const nvb = parseViewBoxAttr(node.attrs['viewBox'])
      if (nvb && nw && nh) {
        const par = parsePreserveAspectRatio(node.attrs['preserveAspectRatio'])
        const t = viewBoxTransform(nvb, nw, nh, par)
        ctx.translate(t.tx, t.ty)
        ctx.scale(t.sx, t.sy)
        ctx.translate(-nvb.x, -nvb.y)
      }
    }
    drawChildren(ctx, node.children, style, rctx)
  } else if (tag === 'use') {
    drawUse(ctx, node, style, rctx)
  } else if (style.visibility !== 'hidden') {
    if (tag === 'rect') drawRect(ctx, node, style, rctx)
    else if (tag === 'circle') drawCircle(ctx, node, style, rctx)
    else if (tag === 'ellipse') drawEllipse(ctx, node, style, rctx)
    else if (tag === 'line') drawLine(ctx, node, style, rctx)
    else if (tag === 'polyline') drawPoly(ctx, node, style, rctx, false)
    else if (tag === 'polygon') drawPoly(ctx, node, style, rctx, true)
    else if (tag === 'path') drawPath(ctx, node, style, rctx)
    else if (tag === 'text') drawText(ctx, node, style, rctx)
    else if (tag === 'image') drawImage(ctx, node, rctx)
  }

  ctx.restore()
}

function drawUse(
  ctx: OffscreenCanvasRenderingContext2D,
  node: SvgNode,
  style: InheritedStyle,
  rctx: RenderContext,
): void {
  if (rctx.useDepth > 12) return
  const href = node.attrs['href'] || node.attrs['xlink:href']
  if (!href || !href.startsWith('#')) return
  const target = rctx.defs.get(href.slice(1))
  if (!target) return
  const x = parseLength(node.attrs['x'])?.px ?? 0
  const y = parseLength(node.attrs['y'])?.px ?? 0
  ctx.save()
  if (x || y) ctx.translate(x, y)
  rctx.useDepth++
  if (target.tagName === 'symbol') {
    const w = parseLength(node.attrs['width'])?.px
    const h = parseLength(node.attrs['height'])?.px
    const vb = parseViewBoxAttr(target.attrs['viewBox'])
    if (vb && w && h) {
      const par = parsePreserveAspectRatio(target.attrs['preserveAspectRatio'])
      const t = viewBoxTransform(vb, w, h, par)
      ctx.translate(t.tx, t.ty)
      ctx.scale(t.sx, t.sy)
      ctx.translate(-vb.x, -vb.y)
    }
    drawChildren(ctx, target.children, style, rctx)
  } else {
    drawNode(ctx, target, style, rctx)
  }
  rctx.useDepth--
  ctx.restore()
}

function applyClipPath(ctx: OffscreenCanvasRenderingContext2D, clipAttr: string | undefined, rctx: RenderContext): void {
  if (!clipAttr) return
  const m = /url\(\s*#([^)\s'"]+)\s*\)/i.exec(clipAttr)
  if (!m) return
  const clipNode = rctx.defs.get(m[1])
  if (!clipNode || clipNode.tagName !== 'clippath') return
  ctx.beginPath()
  for (const child of clipNode.children) {
    traceNodePath(ctx, child)
  }
  ctx.clip()
}

function traceNodePath(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode): void {
  const tag = node.tagName
  if (tag === 'rect') {
    const x = Number(node.attrs['x']) || 0
    const y = Number(node.attrs['y']) || 0
    const w = Number(node.attrs['width']) || 0
    const h = Number(node.attrs['height']) || 0
    const rx = Number(node.attrs['rx']) || 0
    const ry = Number(node.attrs['ry']) || 0
    addRoundedRect(ctx, x, y, w, h, rx, ry)
  } else if (tag === 'circle') {
    const cx = Number(node.attrs['cx']) || 0
    const cy = Number(node.attrs['cy']) || 0
    const r = Number(node.attrs['r']) || 0
    if (r > 0) ctx.arc(cx, cy, r, 0, Math.PI * 2)
  } else if (tag === 'ellipse') {
    const cx = Number(node.attrs['cx']) || 0
    const cy = Number(node.attrs['cy']) || 0
    const rx = Number(node.attrs['rx']) || 0
    const ry = Number(node.attrs['ry']) || 0
    if (rx > 0 && ry > 0) ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  } else if (tag === 'path' && node.attrs['d']) {
    traceSvgPath(ctx, node.attrs['d'], false)
  } else if (tag === 'polygon') {
    const pts = parseNumberList(node.attrs['points'])
    if (pts.length >= 2) {
      ctx.moveTo(pts[0], pts[1])
      for (let i = 2; i + 1 < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
      ctx.closePath()
    }
  }
}

function applyTransform(ctx: OffscreenCanvasRenderingContext2D, t: string | undefined): void {
  if (!t) return
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(t)) !== null) {
    const kind = m[1].toLowerCase()
    const args = parseNumberList(m[2])
    if (kind === 'matrix' && args.length >= 6) {
      ctx.transform(args[0], args[1], args[2], args[3], args[4], args[5])
    } else if (kind === 'translate') {
      ctx.translate(args[0] || 0, args[1] || 0)
    } else if (kind === 'scale') {
      const sx = args[0] ?? 1
      const sy = args[1] !== undefined ? args[1] : sx
      ctx.scale(sx, sy)
    } else if (kind === 'rotate') {
      const deg = args[0] || 0
      const rad = (deg * Math.PI) / 180
      if (args.length >= 3) {
        ctx.translate(args[1], args[2])
        ctx.rotate(rad)
        ctx.translate(-args[1], -args[2])
      } else {
        ctx.rotate(rad)
      }
    } else if (kind === 'skewx') {
      const rad = ((args[0] || 0) * Math.PI) / 180
      ctx.transform(1, 0, Math.tan(rad), 1, 0, 0)
    } else if (kind === 'skewy') {
      const rad = ((args[0] || 0) * Math.PI) / 180
      ctx.transform(1, Math.tan(rad), 0, 1, 0, 0)
    }
  }
}

function fillAndStroke(
  ctx: OffscreenCanvasRenderingContext2D,
  style: InheritedStyle,
  bbox: { x: number; y: number; width: number; height: number },
  rctx: RenderContext,
): void {
  const fillPaint = resolvePaint(ctx, style.fill, style.color, bbox, rctx)
  if (fillPaint !== null && style.fillOpacity > 0) {
    ctx.save()
    ctx.globalAlpha *= style.fillOpacity
    ctx.fillStyle = fillPaint
    ctx.fill(style.fillRule)
    ctx.restore()
  }
  const strokePaint = resolvePaint(ctx, style.stroke, style.color, bbox, rctx)
  if (strokePaint !== null && style.strokeOpacity > 0 && style.strokeWidth > 0) {
    ctx.save()
    ctx.globalAlpha *= style.strokeOpacity
    ctx.strokeStyle = strokePaint
    ctx.lineWidth = style.strokeWidth
    ctx.lineCap = style.strokeLinecap
    ctx.lineJoin = style.strokeLinejoin
    ctx.miterLimit = style.strokeMiterlimit
    if (style.strokeDasharray.length > 0) {
      ctx.setLineDash(style.strokeDasharray)
      ctx.lineDashOffset = style.strokeDashoffset
    }
    ctx.stroke()
    ctx.restore()
  }
}

function addRoundedRect(
  ctx: OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rxRaw: number,
  ryRaw: number,
): void {
  if (w <= 0 || h <= 0) return
  let rx = rxRaw > 0 ? rxRaw : ryRaw > 0 ? ryRaw : 0
  let ry = ryRaw > 0 ? ryRaw : rxRaw > 0 ? rxRaw : 0
  rx = Math.min(rx, w / 2)
  ry = Math.min(ry, h / 2)
  if (rx <= 0 || ry <= 0) {
    ctx.rect(x, y, w, h)
    return
  }
  ctx.moveTo(x + rx, y)
  ctx.lineTo(x + w - rx, y)
  ctx.ellipse(x + w - rx, y + ry, rx, ry, 0, -Math.PI / 2, 0)
  ctx.lineTo(x + w, y + h - ry)
  ctx.ellipse(x + w - rx, y + h - ry, rx, ry, 0, 0, Math.PI / 2)
  ctx.lineTo(x + rx, y + h)
  ctx.ellipse(x + rx, y + h - ry, rx, ry, 0, Math.PI / 2, Math.PI)
  ctx.lineTo(x, y + ry)
  ctx.ellipse(x + rx, y + ry, rx, ry, 0, Math.PI, Math.PI * 1.5)
  ctx.closePath()
}

function drawRect(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode, style: InheritedStyle, rctx: RenderContext): void {
  const x = parseLength(node.attrs['x'], rctx.viewBox.width)?.px ?? 0
  const y = parseLength(node.attrs['y'], rctx.viewBox.height)?.px ?? 0
  const w = parseLength(node.attrs['width'], rctx.viewBox.width)?.px ?? 0
  const h = parseLength(node.attrs['height'], rctx.viewBox.height)?.px ?? 0
  if (w <= 0 || h <= 0) return
  const rx = parseLength(node.attrs['rx'], rctx.viewBox.width)?.px ?? 0
  const ry = parseLength(node.attrs['ry'], rctx.viewBox.height)?.px ?? 0
  ctx.beginPath()
  addRoundedRect(ctx, x, y, w, h, rx, ry)
  fillAndStroke(ctx, style, { x, y, width: w, height: h }, rctx)
}

function drawCircle(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode, style: InheritedStyle, rctx: RenderContext): void {
  const cx = parseLength(node.attrs['cx'], rctx.viewBox.width)?.px ?? 0
  const cy = parseLength(node.attrs['cy'], rctx.viewBox.height)?.px ?? 0
  const r = parseLength(node.attrs['r'], Math.hypot(rctx.viewBox.width, rctx.viewBox.height) / Math.SQRT2)?.px ?? 0
  if (r <= 0) return
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  fillAndStroke(ctx, style, { x: cx - r, y: cy - r, width: r * 2, height: r * 2 }, rctx)
}

function drawEllipse(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode, style: InheritedStyle, rctx: RenderContext): void {
  const cx = parseLength(node.attrs['cx'], rctx.viewBox.width)?.px ?? 0
  const cy = parseLength(node.attrs['cy'], rctx.viewBox.height)?.px ?? 0
  const rx = parseLength(node.attrs['rx'], rctx.viewBox.width)?.px ?? 0
  const ry = parseLength(node.attrs['ry'], rctx.viewBox.height)?.px ?? 0
  if (rx <= 0 || ry <= 0) return
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  fillAndStroke(ctx, style, { x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2 }, rctx)
}

function drawLine(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode, style: InheritedStyle, rctx: RenderContext): void {
  const x1 = parseLength(node.attrs['x1'], rctx.viewBox.width)?.px ?? 0
  const y1 = parseLength(node.attrs['y1'], rctx.viewBox.height)?.px ?? 0
  const x2 = parseLength(node.attrs['x2'], rctx.viewBox.width)?.px ?? 0
  const y2 = parseLength(node.attrs['y2'], rctx.viewBox.height)?.px ?? 0
  const strokePaint = resolvePaint(
    ctx,
    style.stroke,
    style.color,
    { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1) || 1, height: Math.abs(y2 - y1) || 1 },
    rctx,
  )
  if (strokePaint === null || style.strokeOpacity <= 0 || style.strokeWidth <= 0) return
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.globalAlpha *= style.strokeOpacity
  ctx.strokeStyle = strokePaint
  ctx.lineWidth = style.strokeWidth
  ctx.lineCap = style.strokeLinecap
  ctx.lineJoin = style.strokeLinejoin
  if (style.strokeDasharray.length > 0) {
    ctx.setLineDash(style.strokeDasharray)
    ctx.lineDashOffset = style.strokeDashoffset
  }
  ctx.stroke()
  ctx.restore()
}

function drawPoly(
  ctx: OffscreenCanvasRenderingContext2D,
  node: SvgNode,
  style: InheritedStyle,
  rctx: RenderContext,
  close: boolean,
): void {
  const pts = parseNumberList(node.attrs['points'])
  if (pts.length < 2) return
  let minX = pts[0], maxX = pts[0], minY = pts[1], maxY = pts[1]
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i + 1 < pts.length; i += 2) {
    const px = pts[i], py = pts[i + 1]
    ctx.lineTo(px, py)
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }
  if (close) ctx.closePath()
  fillAndStroke(ctx, style, { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) }, rctx)
}

function drawPath(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode, style: InheritedStyle, rctx: RenderContext): void {
  const d = node.attrs['d']
  if (!d) return
  const bbox = traceSvgPath(ctx, d, true)
  fillAndStroke(ctx, style, bbox, rctx)
}

function drawText(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode, style: InheritedStyle, rctx: RenderContext): void {
  const x = parseLength(node.attrs['x'], rctx.viewBox.width)?.px ?? 0
  const y = parseLength(node.attrs['y'], rctx.viewBox.height)?.px ?? 0
  const dx = parseLength(node.attrs['dx'])?.px ?? 0
  const dy = parseLength(node.attrs['dy'])?.px ?? 0
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize}px ${style.fontFamily}`
  ctx.font = font
  ctx.textAlign = style.textAnchor === 'middle' ? 'center' : style.textAnchor === 'end' ? 'right' : 'left'
  ctx.textBaseline =
    style.dominantBaseline === 'central' || style.dominantBaseline === 'middle'
      ? 'middle'
      : style.dominantBaseline === 'hanging'
        ? 'hanging'
        : style.dominantBaseline === 'text-before-edge'
          ? 'top'
          : 'alphabetic'

  const renderString = (str: string, tx: number, ty: number, s: InheritedStyle) => {
    if (!str) return
    const f = `${s.fontStyle} ${s.fontWeight} ${s.fontSize}px ${s.fontFamily}`
    ctx.font = f
    const m = ctx.measureText(str)
    const bbox = { x: tx, y: ty - s.fontSize, width: Math.max(1, m.width), height: Math.max(1, s.fontSize) }
    const fillPaint = resolvePaint(ctx, s.fill, s.color, bbox, rctx)
    if (fillPaint !== null && s.fillOpacity > 0) {
      ctx.save()
      ctx.globalAlpha *= s.fillOpacity
      ctx.fillStyle = fillPaint
      ctx.fillText(str, tx, ty)
      ctx.restore()
    }
    const strokePaint = resolvePaint(ctx, s.stroke, s.color, bbox, rctx)
    if (strokePaint !== null && s.strokeOpacity > 0 && s.strokeWidth > 0) {
      ctx.save()
      ctx.globalAlpha *= s.strokeOpacity
      ctx.strokeStyle = strokePaint
      ctx.lineWidth = s.strokeWidth
      ctx.strokeText(str, tx, ty)
      ctx.restore()
    }
  }

  let curX = x + dx
  let curY = y + dy
  if (node.children.length > 0 && node.rawChildren) {
    for (const part of node.rawChildren) {
      if ('kind' in part) {
        const str = part.value.replace(/\s+/g, ' ')
        renderString(str, curX, curY, style)
        curX += ctx.measureText(str).width
      } else if (part.tagName === 'tspan') {
        const ts = resolveStyle(part, style, rctx.rules)
        if (part.attrs['x'] !== undefined) curX = parseLength(part.attrs['x'], rctx.viewBox.width)?.px ?? curX
        if (part.attrs['y'] !== undefined) curY = parseLength(part.attrs['y'], rctx.viewBox.height)?.px ?? curY
        if (part.attrs['dx'] !== undefined) curX += parseLength(part.attrs['dx'])?.px ?? 0
        if (part.attrs['dy'] !== undefined) curY += parseLength(part.attrs['dy'])?.px ?? 0
        const str = collectText(part).replace(/\s+/g, ' ')
        renderString(str, curX, curY, ts)
        curX += ctx.measureText(str).width
      }
    }
  } else {
    renderString(collectText(node).replace(/\s+/g, ' ').trim(), curX, curY, style)
  }
}

function drawImage(ctx: OffscreenCanvasRenderingContext2D, node: SvgNode, rctx: RenderContext): void {
  const href = node.attrs['href'] || node.attrs['xlink:href']
  if (!href) return
  const bmp = rctx.images.get(href)
  if (!bmp) return
  const x = parseLength(node.attrs['x'], rctx.viewBox.width)?.px ?? 0
  const y = parseLength(node.attrs['y'], rctx.viewBox.height)?.px ?? 0
  const w = parseLength(node.attrs['width'], rctx.viewBox.width)?.px ?? bmp.width
  const h = parseLength(node.attrs['height'], rctx.viewBox.height)?.px ?? bmp.height
  ctx.drawImage(bmp, x, y, w, h)
}

function parseNumberList(s: string | undefined): number[] {
  if (!s) return []
  const m = s.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)
  return m ? m.map(Number) : []
}

/**
 * Full SVG path parser and Canvas2D tracer.
 * Supports M/m, L/l, H/h, V/v, C/c, S/s, Q/q, T/t, A/a, Z/z, scientific notation,
 * compact arc flags, and implicit repeated commands.
 */
function traceSvgPath(
  ctx: OffscreenCanvasRenderingContext2D,
  d: string,
  begin: boolean,
): { x: number; y: number; width: number; height: number } {
  if (begin) ctx.beginPath()
  let idx = 0
  const len = d.length
  let cmd = ''
  let cx = 0, cy = 0
  let sx = 0, sy = 0
  let lastCx = 0, lastCy = 0
  let lastCmd = ''
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity

  const expand = (x: number, y: number) => {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }

  const skipWsComma = () => {
    while (idx < len) {
      const ch = d[idx]
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === ',') idx++
      else break
    }
  }

  const readNum = (): number | null => {
    skipWsComma()
    if (idx >= len) return null
    const start = idx
    if (d[idx] === '+' || d[idx] === '-') idx++
    let hasDigits = false
    while (idx < len && d[idx] >= '0' && d[idx] <= '9') { idx++; hasDigits = true }
    if (idx < len && d[idx] === '.') {
      idx++
      while (idx < len && d[idx] >= '0' && d[idx] <= '9') { idx++; hasDigits = true }
    }
    if (!hasDigits) { idx = start; return null }
    if (idx < len && (d[idx] === 'e' || d[idx] === 'E')) {
      const expStart = idx
      idx++
      if (idx < len && (d[idx] === '+' || d[idx] === '-')) idx++
      let expDigits = false
      while (idx < len && d[idx] >= '0' && d[idx] <= '9') { idx++; expDigits = true }
      if (!expDigits) idx = expStart
    }
    return Number(d.slice(start, idx))
  }

  const readFlag = (): number | null => {
    skipWsComma()
    if (idx >= len) return null
    if (d[idx] === '0' || d[idx] === '1') {
      return d[idx++] === '1' ? 1 : 0
    }
    return null
  }

  let guard = 0
  while (idx < len && guard++ < 500_000) {
    skipWsComma()
    if (idx >= len) break
    const ch = d[idx]
    if (/[a-zA-Z]/.test(ch)) {
      cmd = ch
      idx++
    } else if (!cmd) {
      break
    }

    const rel = cmd === cmd.toLowerCase()
    const up = cmd.toUpperCase()

    if (up === 'M') {
      const x = readNum()
      const y = readNum()
      if (x === null || y === null) break
      cx = rel ? cx + x : x
      cy = rel ? cy + y : y
      sx = cx
      sy = cy
      ctx.moveTo(cx, cy)
      expand(cx, cy)
      lastCmd = cmd
      // Subsequent coordinate pairs are implicitly L or l
      cmd = rel ? 'l' : 'L'
    } else if (up === 'L') {
      const x = readNum()
      const y = readNum()
      if (x === null || y === null) break
      cx = rel ? cx + x : x
      cy = rel ? cy + y : y
      ctx.lineTo(cx, cy)
      expand(cx, cy)
      lastCmd = cmd
    } else if (up === 'H') {
      const x = readNum()
      if (x === null) break
      cx = rel ? cx + x : x
      ctx.lineTo(cx, cy)
      expand(cx, cy)
      lastCmd = cmd
    } else if (up === 'V') {
      const y = readNum()
      if (y === null) break
      cy = rel ? cy + y : y
      ctx.lineTo(cx, cy)
      expand(cx, cy)
      lastCmd = cmd
    } else if (up === 'C') {
      const x1 = readNum(), y1 = readNum(), x2 = readNum(), y2 = readNum(), x = readNum(), y = readNum()
      if (x1 === null || y1 === null || x2 === null || y2 === null || x === null || y === null) break
      const ax1 = rel ? cx + x1 : x1
      const ay1 = rel ? cy + y1 : y1
      const ax2 = rel ? cx + x2 : x2
      const ay2 = rel ? cy + y2 : y2
      const ax = rel ? cx + x : x
      const ay = rel ? cy + y : y
      ctx.bezierCurveTo(ax1, ay1, ax2, ay2, ax, ay)
      expand(ax1, ay1); expand(ax2, ay2); expand(ax, ay)
      lastCx = ax2; lastCy = ay2
      cx = ax; cy = ay
      lastCmd = cmd
    } else if (up === 'S') {
      const x2 = readNum(), y2 = readNum(), x = readNum(), y = readNum()
      if (x2 === null || y2 === null || x === null || y === null) break
      const prevUp = lastCmd.toUpperCase()
      const ax1 = prevUp === 'C' || prevUp === 'S' ? 2 * cx - lastCx : cx
      const ay1 = prevUp === 'C' || prevUp === 'S' ? 2 * cy - lastCy : cy
      const ax2 = rel ? cx + x2 : x2
      const ay2 = rel ? cy + y2 : y2
      const ax = rel ? cx + x : x
      const ay = rel ? cy + y : y
      ctx.bezierCurveTo(ax1, ay1, ax2, ay2, ax, ay)
      expand(ax1, ay1); expand(ax2, ay2); expand(ax, ay)
      lastCx = ax2; lastCy = ay2
      cx = ax; cy = ay
      lastCmd = cmd
    } else if (up === 'Q') {
      const x1 = readNum(), y1 = readNum(), x = readNum(), y = readNum()
      if (x1 === null || y1 === null || x === null || y === null) break
      const ax1 = rel ? cx + x1 : x1
      const ay1 = rel ? cy + y1 : y1
      const ax = rel ? cx + x : x
      const ay = rel ? cy + y : y
      ctx.quadraticCurveTo(ax1, ay1, ax, ay)
      expand(ax1, ay1); expand(ax, ay)
      lastCx = ax1; lastCy = ay1
      cx = ax; cy = ay
      lastCmd = cmd
    } else if (up === 'T') {
      const x = readNum(), y = readNum()
      if (x === null || y === null) break
      const prevUp = lastCmd.toUpperCase()
      const ax1 = prevUp === 'Q' || prevUp === 'T' ? 2 * cx - lastCx : cx
      const ay1 = prevUp === 'Q' || prevUp === 'T' ? 2 * cy - lastCy : cy
      const ax = rel ? cx + x : x
      const ay = rel ? cy + y : y
      ctx.quadraticCurveTo(ax1, ay1, ax, ay)
      expand(ax1, ay1); expand(ax, ay)
      lastCx = ax1; lastCy = ay1
      cx = ax; cy = ay
      lastCmd = cmd
    } else if (up === 'A') {
      const rx = readNum(), ry = readNum(), rot = readNum(), large = readFlag(), sweep = readFlag(), x = readNum(), y = readNum()
      if (rx === null || ry === null || rot === null || large === null || sweep === null || x === null || y === null) break
      const ax = rel ? cx + x : x
      const ay = rel ? cy + y : y
      drawArc(ctx, cx, cy, rx, ry, rot, large, sweep, ax, ay)
      expand(ax, ay)
      cx = ax; cy = ay
      lastCmd = cmd
    } else if (up === 'Z') {
      ctx.closePath()
      cx = sx; cy = sy
      lastCmd = cmd
      cmd = ''
    } else {
      break
    }
  }

  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 1, height: 1 }
  return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) }
}

/**
 * Convert an SVG elliptical arc (endpoint parameterization) to cubic Bezier curves.
 * Follows W3C SVG 1.1 Implementation Notes F.6.5 / F.6.6.
 */
function drawArc(
  ctx: OffscreenCanvasRenderingContext2D,
  x1: number,
  y1: number,
  rxRaw: number,
  ryRaw: number,
  angleDeg: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number,
): void {
  if (x1 === x2 && y1 === y2) return
  let rx = Math.abs(rxRaw)
  let ry = Math.abs(ryRaw)
  if (rx === 0 || ry === 0) {
    ctx.lineTo(x2, y2)
    return
  }

  const phi = (angleDeg * Math.PI) / 180
  const cosPhi = Math.cos(phi)
  const sinPhi = Math.sin(phi)

  // Step 1: Compute (x1', y1')
  const dx = (x1 - x2) / 2
  const dy = (y1 - y2) / 2
  const x1p = cosPhi * dx + sinPhi * dy
  const y1p = -sinPhi * dx + cosPhi * dy

  // Ensure radii are large enough
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    const sq = Math.sqrt(lambda)
    rx *= sq
    ry *= sq
  }

  // Step 2: Compute (cx', cy')
  const rx2 = rx * rx
  const ry2 = ry * ry
  const x1p2 = x1p * x1p
  const y1p2 = y1p * y1p
  const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2)
  const den = rx2 * y1p2 + ry2 * x1p2 || 1e-12
  const sign = largeArc === sweep ? -1 : 1
  const coef = sign * Math.sqrt(num / den)
  const cxp = coef * ((rx * y1p) / ry)
  const cyp = coef * (-(ry * x1p) / rx)

  // Step 3: Compute (cx, cy)
  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2

  // Step 4: Compute theta1 and dtheta
  const vecAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy
    const len = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy)) || 1
    let a = Math.acos(Math.max(-1, Math.min(1, dot / len)))
    if (ux * vy - uy * vx < 0) a = -a
    return a
  }

  const theta1 = vecAngle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  let dtheta = vecAngle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (!sweep && dtheta > 0) dtheta -= Math.PI * 2
  if (sweep && dtheta < 0) dtheta += Math.PI * 2

  // Split into segments <= 90 degrees and emit cubic Beziers
  const segs = Math.max(1, Math.ceil(Math.abs(dtheta) / (Math.PI / 2)))
  const delta = dtheta / segs
  const t = (4 / 3) * Math.tan(delta / 4)

  for (let i = 0; i < segs; i++) {
    const a1 = theta1 + i * delta
    const a2 = a1 + delta
    const cos1 = Math.cos(a1), sin1 = Math.sin(a1)
    const cos2 = Math.cos(a2), sin2 = Math.sin(a2)

    const p1x = cos1 - t * sin1
    const p1y = sin1 + t * cos1
    const p2x = cos2 + t * sin2
    const p2y = sin2 - t * cos2

    const map = (px: number, py: number): [number, number] => [
      cosPhi * rx * px - sinPhi * ry * py + cx,
      sinPhi * rx * px + cosPhi * ry * py + cy,
    ]
    const [c1x, c1y] = map(p1x, p1y)
    const [c2x, c2y] = map(p2x, p2y)
    const [ex, ey] = map(cos2, sin2)
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey)
  }
}
