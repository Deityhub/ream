// Zero-dependency, worker-safe SVG XML parser and root-element utilities.
// No DOM types, no React, no engine imports.

export interface SvgNode {
  tagName: string
  /** local tag name in lowercase without namespace prefix */
  rawTagName: string
  attrs: Record<string, string>
  children: SvgNode[]
  /** decoded text content (for text, tspan, style, title, desc, etc.) */
  text: string
  /** raw inner XML (only populated for style/script/title/desc/text when useful) */
  rawChildren?: (SvgNode | { kind: 'text'; value: string })[]
}

export interface ViewBoxRect {
  x: number
  y: number
  width: number
  height: number
}

export interface SvgLength {
  value: number
  unit: string
  px: number
}

export interface SvgDimensions {
  width: number
  height: number
  viewBox: ViewBoxRect | null
  widthAttr: string | null
  heightAttr: string | null
  widthLength: SvgLength | null
  heightLength: SvgLength | null
  preserveAspectRatio: string | null
  aspect: number
}

export interface SvgInfo {
  viewBox?: string
  width?: string
  height?: string
  preserveAspectRatio?: string
  title?: string
  desc?: string
  elementCount: number
  pathCount: number
  hasComments: boolean
  hasMetadata: boolean
  hasEditorData: boolean
  hasXmlDecl: boolean
  hasStyle: boolean
  hasDefs: boolean
  uniqueColors: number
}

const LENGTH_RE = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*([a-zA-Z%]*)\s*$/

/** Convert a CSS/SVG length string to pixels (using 96dpi for physical units). */
export function parseLength(value: string | undefined, base = 0): SvgLength | null {
  if (!value) return null
  const m = LENGTH_RE.exec(value)
  if (!m) return null
  const n = Number(m[1])
  if (!Number.isFinite(n)) return null
  const unit = (m[2] || '').toLowerCase()
  let px: number
  switch (unit) {
    case '':
    case 'px':
      px = n
      break
    case '%':
      px = base > 0 ? base * (n / 100) : n
      break
    case 'pt':
      px = (n * 96) / 72
      break
    case 'pc':
      px = n * 16
      break
    case 'in':
      px = n * 96
      break
    case 'cm':
      px = (n * 96) / 2.54
      break
    case 'mm':
      px = (n * 96) / 25.4
      break
    case 'em':
    case 'rem':
      px = n * 16
      break
    default:
      px = n
  }
  return { value: n, unit, px }
}

/** Parse a viewBox attribute string into { x, y, width, height }. */
export function parseViewBoxAttr(value: string | undefined): ViewBoxRect | null {
  if (!value) return null
  const nums = value.trim().split(/[\s,]+/).filter(Boolean).map(Number)
  if (nums.length < 4 || nums.slice(0, 4).some((n) => !Number.isFinite(n))) return null
  const [x, y, width, height] = nums
  if (width <= 0 || height <= 0) return null
  return { x, y, width, height }
}

/** Decode standard XML and numeric character entities. */
export function decodeEntities(s: string): string {
  if (!s.includes('&')) return s
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (whole, ent: string) => {
    if (ent === 'amp') return '&'
    if (ent === 'lt') return '<'
    if (ent === 'gt') return '>'
    if (ent === 'quot') return '"'
    if (ent === 'apos') return "'"
    if (ent.startsWith('#x')) {
      const code = parseInt(ent.slice(2), 16)
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
    }
    if (ent.startsWith('#')) {
      const code = parseInt(ent.slice(1), 10)
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
    }
    return whole
  })
}

/** Escape text for safe inclusion in an XML attribute value or element body. */
export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Strip namespace prefix from a tag or attribute name ("svg:rect" -> "rect"). */
export function localName(name: string): string {
  const colon = name.indexOf(':')
  return colon === -1 ? name : name.slice(colon + 1)
}

/** Parse attributes from the inside of an opening tag (after the tag name). */
export function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const re = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/g
  let m: RegExpExecArray | null
  while ((m = re.exec(raw)) !== null) {
    const key = m[1]
    const val = m[2] ?? m[3] ?? m[4] ?? ''
    attrs[key] = decodeEntities(val)
  }
  return attrs
}

/** Find the byte/character span of the root `<svg ...>` opening tag in `text`. */
export function findRootSvgTag(text: string): { start: number; end: number; attrStart: number; attrEnd: number; selfClosing: boolean; tagName: string; attrs: Record<string, string> } | null {
  const len = text.length
  let i = 0
  while (i < len) {
    const lt = text.indexOf('<', i)
    if (lt === -1) return null
    if (text.startsWith('<!--', lt)) {
      const end = text.indexOf('-->', lt + 4)
      if (end === -1) return null
      i = end + 3
      continue
    }
    if (text.startsWith('<?', lt)) {
      const end = text.indexOf('?>', lt + 2)
      if (end === -1) return null
      i = end + 2
      continue
    }
    if (text.startsWith('<!DOCTYPE', lt) || text.startsWith('<!doctype', lt)) {
      // Handle internal subset `[...]` if present
      let j = lt + 9
      let bracketDepth = 0
      while (j < len) {
        const ch = text[j]
        if (ch === '[') bracketDepth++
        else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1)
        else if (ch === '>' && bracketDepth === 0) break
        j++
      }
      if (j >= len) return null
      i = j + 1
      continue
    }
    if (text.startsWith('<![CDATA[', lt)) {
      const end = text.indexOf(']]>', lt + 9)
      if (end === -1) return null
      i = end + 3
      continue
    }
    // Opening tag: scan respecting quotes so `>` inside attributes doesn't end the tag
    const gt = findTagEnd(text, lt + 1)
    if (gt === -1) return null
    const inner = text.slice(lt + 1, gt)
    const nameMatch = /^([^\s/>]+)/.exec(inner)
    if (nameMatch) {
      const rawName = nameMatch[1]
      if (!rawName.startsWith('/') && localName(rawName).toLowerCase() === 'svg') {
        const trimmed = inner.trimEnd()
        const selfClosing = trimmed.endsWith('/')
        const attrStart = lt + 1 + rawName.length
        const attrEnd = selfClosing ? lt + 1 + trimmed.length - 1 : gt
        const attrText = text.slice(attrStart, attrEnd)
        return {
          start: lt,
          end: gt + 1,
          attrStart,
          attrEnd,
          selfClosing,
          tagName: rawName,
          attrs: parseAttributes(attrText),
        }
      }
    }
    i = gt + 1
  }
  return null
}

/** Find the closing `>` of a tag starting at `from`, skipping quoted attribute values. */
function findTagEnd(text: string, from: number): number {
  let quote: string | null = null
  for (let i = from; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === quote) quote = null
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '>') {
      return i
    }
  }
  return -1
}

/** Replace or add an attribute on the root `<svg>` opening tag only. */
export function setRootAttr(text: string, name: string, value: string): string {
  const tag = findRootSvgTag(text)
  if (!tag) return text
  const rawAttrs = text.slice(tag.attrStart, tag.attrEnd)
  const escaped = escapeXml(value)
  const re = new RegExp(`(^|\\s)(${escapeRegExp(name)})\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s/>]+)`, 'i')
  let nextAttrs: string
  if (re.test(rawAttrs)) {
    nextAttrs = rawAttrs.replace(re, `$1$2="${escaped}"`)
  } else {
    const trimmed = rawAttrs.trimEnd()
    nextAttrs = `${trimmed} ${name}="${escaped}"`
  }
  const tail = tag.selfClosing ? '/>' : '>'
  return `${text.slice(0, tag.start)}<${tag.tagName}${nextAttrs}${tail}${text.slice(tag.end)}`
}

/** Remove an attribute from the root `<svg>` opening tag only. */
export function removeRootAttr(text: string, name: string): string {
  const tag = findRootSvgTag(text)
  if (!tag) return text
  const rawAttrs = text.slice(tag.attrStart, tag.attrEnd)
  const re = new RegExp(`\\s+${escapeRegExp(name)}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s/>]+)`, 'i')
  if (!re.test(rawAttrs)) return text
  const nextAttrs = rawAttrs.replace(re, '')
  const tail = tag.selfClosing ? '/>' : '>'
  return `${text.slice(0, tag.start)}<${tag.tagName}${nextAttrs}${tail}${text.slice(tag.end)}`
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Check whether text contains a root `<svg>` element. */
export function isSvgText(text: string): boolean {
  return findRootSvgTag(text) !== null
}

/** Compute normalized dimensions and viewBox from the root `<svg>` element. */
export function getSvgDimensions(text: string, fallbackWidth = 300): SvgDimensions | null {
  const root = findRootSvgTag(text)
  if (!root) return null
  const attrs = root.attrs
  const vb = parseViewBoxAttr(attrs['viewBox'])
  const widthAttr = attrs['width'] ?? null
  const heightAttr = attrs['height'] ?? null
  const wLen = widthAttr ? parseLength(widthAttr, vb?.width ?? fallbackWidth) : null
  const hLen = heightAttr ? parseLength(heightAttr, vb?.height ?? fallbackWidth) : null
  const wVal = wLen && wLen.px > 0 && wLen.unit !== '%' ? wLen.px : null
  const hVal = hLen && hLen.px > 0 && hLen.unit !== '%' ? hLen.px : null

  let width: number
  let height: number
  if (wVal && hVal) {
    width = wVal
    height = hVal
  } else if (wVal && vb) {
    width = wVal
    height = wVal * (vb.height / vb.width)
  } else if (hVal && vb) {
    height = hVal
    width = hVal * (vb.width / vb.height)
  } else if (vb) {
    width = vb.width
    height = vb.height
  } else if (wVal) {
    width = wVal
    height = wVal
  } else if (hVal) {
    width = hVal
    height = hVal
  } else {
    width = fallbackWidth
    height = fallbackWidth
  }

  return {
    width,
    height,
    viewBox: vb,
    widthAttr,
    heightAttr,
    widthLength: wLen,
    heightLength: hLen,
    preserveAspectRatio: attrs['preserveAspectRatio'] ?? null,
    aspect: height > 0 ? width / height : 1,
  }
}

/** Stack-based XML parser that properly handles nested same-name tags, CDATA, entities, and mixed content. */
export function parseSvgTree(xml: string): SvgNode[] {
  const roots: SvgNode[] = []
  const stack: SvgNode[] = []
  const len = xml.length
  let i = 0

  const appendText = (rawText: string) => {
    const parent = stack[stack.length - 1]
    if (!parent || !rawText) return
    const decoded = decodeEntities(rawText)
    parent.text += decoded
    if (!parent.rawChildren) parent.rawChildren = []
    parent.rawChildren.push({ kind: 'text', value: decoded })
  }

  while (i < len) {
    const lt = xml.indexOf('<', i)
    if (lt === -1) {
      appendText(xml.slice(i))
      break
    }
    if (lt > i) {
      appendText(xml.slice(i, lt))
    }

    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4)
      if (end === -1) break
      i = end + 3
      continue
    }
    if (xml.startsWith('<?', lt)) {
      const end = xml.indexOf('?>', lt + 2)
      if (end === -1) break
      i = end + 2
      continue
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9)
      if (end === -1) break
      const cdata = xml.slice(lt + 9, end)
      const parent = stack[stack.length - 1]
      if (parent) {
        parent.text += cdata
        if (!parent.rawChildren) parent.rawChildren = []
        parent.rawChildren.push({ kind: 'text', value: cdata })
      }
      i = end + 3
      continue
    }
    if (xml.startsWith('<!', lt)) {
      let j = lt + 2
      let bracketDepth = 0
      while (j < len) {
        const ch = xml[j]
        if (ch === '[') bracketDepth++
        else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1)
        else if (ch === '>' && bracketDepth === 0) break
        j++
      }
      if (j >= len) break
      i = j + 1
      continue
    }

    const gt = findTagEnd(xml, lt + 1)
    if (gt === -1) break
    const tagContent = xml.slice(lt + 1, gt)

    if (tagContent.startsWith('/')) {
      const closeName = localName(tagContent.slice(1).trim()).toLowerCase()
      // Pop up to the matching tag (tolerates minor unclosed tags)
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].tagName === closeName) {
          stack.length = k
          break
        }
      }
      i = gt + 1
      continue
    }

    const trimmedEnd = tagContent.trimEnd()
    const selfClosing = trimmedEnd.endsWith('/')
    const nameMatch = /^([^\s/>]+)/.exec(tagContent)
    if (!nameMatch) {
      i = gt + 1
      continue
    }
    const rawTagName = nameMatch[1]
    const tagName = localName(rawTagName).toLowerCase()
    const attrPart = trimmedEnd.slice(rawTagName.length, selfClosing ? trimmedEnd.length - 1 : trimmedEnd.length)
    const attrs = parseAttributes(attrPart)

    const node: SvgNode = {
      tagName,
      rawTagName,
      attrs,
      children: [],
      text: '',
    }

    if (stack.length > 0) {
      const parent = stack[stack.length - 1]
      parent.children.push(node)
      if (!parent.rawChildren) parent.rawChildren = []
      parent.rawChildren.push(node)
    } else {
      roots.push(node)
    }

    if (!selfClosing) {
      stack.push(node)
    }
    i = gt + 1
  }

  return roots
}

/** Find the root `<svg>` node in a parsed tree. */
export function findSvgNode(nodes: SvgNode[]): SvgNode | null {
  for (const n of nodes) {
    if (n.tagName === 'svg') return n
  }
  return null
}

/** Collect all text inside a node and its descendants. */
export function collectText(node: SvgNode): string {
  if (!node.rawChildren) return node.text
  let out = ''
  for (const child of node.rawChildren) {
    out += 'kind' in child ? child.value : collectText(child)
  }
  return out
}

/** Round a numeric string to `precision` decimal places and strip trailing zeros. */
export function formatNum(n: number, precision = 2): string {
  if (!Number.isFinite(n)) return '0'
  const factor = Math.pow(10, precision)
  const rounded = Math.round(n * factor) / factor
  if (Object.is(rounded, -0)) return '0'
  return String(rounded)
}

/** Inspect an SVG file's root metadata and structure accurately. */
export function inspectSvg(text: string): SvgInfo | null {
  const root = findRootSvgTag(text)
  if (!root) return null
  const nodes = parseSvgTree(text)
  const svg = findSvgNode(nodes)
  if (!svg) return null

  let elementCount = 0
  let pathCount = 0
  let hasMetadata = false
  let hasStyle = false
  let hasDefs = false
  let title: string | undefined
  let desc: string | undefined
  const colors = new Set<string>()

  const recordColor = (val: string | undefined) => {
    if (!val) return
    const v = val.trim().toLowerCase()
    if (!v || v === 'none' || v === 'transparent' || v === 'inherit' || v.startsWith('url(')) return
    colors.add(v)
  }

  const walk = (n: SvgNode) => {
    elementCount++
    if (n.tagName === 'path') pathCount++
    if (n.tagName === 'metadata') hasMetadata = true
    if (n.tagName === 'style') hasStyle = true
    if (n.tagName === 'defs') hasDefs = true
    if (n.tagName === 'title' && title === undefined) title = collectText(n).trim()
    if (n.tagName === 'desc' && desc === undefined) desc = collectText(n).trim()
    recordColor(n.attrs['fill'])
    recordColor(n.attrs['stroke'])
    recordColor(n.attrs['stop-color'])
    const style = n.attrs['style']
    if (style) {
      const mFill = /(?:^|;)\s*fill\s*:\s*([^;]+)/i.exec(style)
      if (mFill) recordColor(mFill[1])
      const mStroke = /(?:^|;)\s*stroke\s*:\s*([^;]+)/i.exec(style)
      if (mStroke) recordColor(mStroke[1])
      const mStop = /(?:^|;)\s*stop-color\s*:\s*([^;]+)/i.exec(style)
      if (mStop) recordColor(mStop[1])
    }
    for (const c of n.children) walk(c)
  }
  walk(svg)

  return {
    viewBox: root.attrs['viewBox'],
    width: root.attrs['width'],
    height: root.attrs['height'],
    preserveAspectRatio: root.attrs['preserveAspectRatio'],
    title: title || undefined,
    desc: desc || undefined,
    elementCount,
    pathCount,
    hasComments: /<!--[\s\S]*?-->/.test(text),
    hasMetadata,
    hasEditorData: /inkscape:|sodipodi:|xmlns:inkscape|xmlns:sodipodi|xmlns:sketch|data-name=|sketch:type=/i.test(text),
    hasXmlDecl: /<\?xml[\s\S]*?\?>/i.test(text) || /<!DOCTYPE[\s\S]*?>/i.test(text),
    hasStyle,
    hasDefs,
    uniqueColors: colors.size,
  }
}
