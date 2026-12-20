import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { formatNum, isSvgText } from '../svg-xml.ts'

export type OptimizeSvgOptions = {
  removeComments: boolean
  removeMetadata: boolean
  removeTitle: boolean
  removeDesc: boolean
  removeEditorData: boolean
  removeXmlDecl: boolean
  removeEmptyGroups: boolean
  collapseWhitespace: boolean
  roundNumbers: boolean
  precision: number
  pretty: boolean
}

export const defaultOptions: OptimizeSvgOptions = {
  removeComments: true,
  removeMetadata: true,
  removeTitle: false,
  removeDesc: false,
  removeEditorData: true,
  removeXmlDecl: true,
  removeEmptyGroups: true,
  collapseWhitespace: true,
  roundNumbers: true,
  precision: 2,
  pretty: false,
}

export const run: RunFn<OptimizeSvgOptions> = async (files, options, { progress }) => {
  const o: OptimizeSvgOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!isSvgText(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const result = optimizeSvg(text, o)
    outputs.push({
      name: `${baseName(f.name)}-optimized.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(result),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}

/**
 * Safely optimize an SVG string without corrupting `<text>`, `<tspan>`, `<style>`, or `<script>` contents.
 */
export function optimizeSvg(input: string, o: OptimizeSvgOptions): string {
  let t = input

  if (o.removeXmlDecl) {
    t = t.replace(/<\?xml[\s\S]*?\?>\s*/gi, '')
    t = t.replace(/<!DOCTYPE[\s\S]*?>\s*/gi, '')
  }

  if (o.removeComments) {
    t = t.replace(/<!--[\s\S]*?-->/g, '')
  }

  if (o.removeMetadata) {
    t = t.replace(/<metadata\b[^>]*>[\s\S]*?<\/metadata>/gi, '')
    t = t.replace(/<metadata\b[^>]*\/>/gi, '')
  }

  if (o.removeTitle) {
    t = t.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    t = t.replace(/<title\b[^>]*\/>/gi, '')
  }

  if (o.removeDesc) {
    t = t.replace(/<desc\b[^>]*>[\s\S]*?<\/desc>/gi, '')
    t = t.replace(/<desc\b[^>]*\/>/gi, '')
  }

  if (o.removeEditorData) {
    // Remove Inkscape / Sodipodi / Sketch / Adobe editor elements
    t = t.replace(/<(?:sodipodi|inkscape|rdf|cc|dc|sketch|adobe):[a-zA-Z0-9_-]+\b[^>]*>[\s\S]*?<\/(?:sodipodi|inkscape|rdf|cc|dc|sketch|adobe):[a-zA-Z0-9_-]+>/gi, '')
    t = t.replace(/<(?:sodipodi|inkscape|rdf|cc|dc|sketch|adobe):[a-zA-Z0-9_-]+\b[^>]*\/>/gi, '')
    // Remove editor attributes and unused editor namespace declarations
    t = t.replace(/\s+(?:inkscape|sodipodi|sketch):[a-zA-Z0-9_-]+=(?:"[^"]*"|'[^']*')/gi, '')
    t = t.replace(/\s+xmlns:(?:inkscape|sodipodi|sketch|dc|cc|rdf|i|x|a|ns\d*)=(?:"[^"]*"|'[^']*')/gi, '')
    t = t.replace(/\s+data-name=(?:"[^"]*"|'[^']*')/gi, '')
  }

  if (o.roundNumbers) {
    const p = Math.max(0, Math.min(6, Math.round(o.precision)))
    t = roundNumericAttrs(t, p)
  }

  if (o.removeEmptyGroups) {
    // Iteratively remove empty <g> and <defs> blocks (without attributes that could carry clip/filter/transform)
    let prev: string
    do {
      prev = t
      t = t.replace(/<(g|defs)\b(?:\s[^>]*)?>\s*<\/\1>/gi, (whole, tag: string) => {
        // Keep <g> if it has id/filter/mask/clip-path? Actually empty <g> renders nothing visually.
        return tag.toLowerCase() === 'defs' ? '' : whole.includes('id=') ? whole : ''
      })
      t = t.replace(/<(g|defs)\s*\/>/gi, '')
    } while (t !== prev)
  }

  if (o.pretty) {
    t = prettyFormatSvg(t)
  } else if (o.collapseWhitespace) {
    t = minifyPreservingContent(t)
  }

  return t.trim()
}

const NUMERIC_ATTR_RE = /\b(d|points|viewBox|transform|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|dx|dy|stroke-width|stroke-dashoffset|stroke-dasharray|offset)=("([^"]*)"|'([^']*)')/gi

function roundNumericAttrs(svg: string, precision: number): string {
  // Only rewrite inside opening tags (avoid touching text content)
  return svg.replace(/<[a-zA-Z][^>]*>/g, (tag) => {
    if (tag.startsWith('</')) return tag
    return tag.replace(NUMERIC_ATTR_RE, (_m, name: string, _q: string, dq?: string, sq?: string) => {
      const val = dq ?? sq ?? ''
      const rounded = val.replace(/-?\d+\.\d+/g, (numStr) => {
        const n = Number(numStr)
        if (!Number.isFinite(n)) return numStr
        return formatNum(n, precision)
      })
      return `${name}="${rounded}"`
    })
  })
}

/**
 * Minify whitespace between tags and inside tag headers without altering text inside
 * `<text>`, `<tspan>`, `<style>`, `<script>`, `<title>`, `<desc>`, or CDATA blocks.
 */
function minifyPreservingContent(svg: string): string {
  const saved: string[] = []
  const stash = (s: string) => {
    const idx = saved.length
    saved.push(s)
    return `\u0000${idx}\u0000`
  }

  // Stash sensitive blocks verbatim (except collapsing CSS whitespace lightly)
  let t = svg.replace(/<(text|tspan|style|script|title|desc)\b[^>]*>[\s\S]*?<\/\1>/gi, (block, tag: string) => {
    if (tag.toLowerCase() === 'style') {
      const compact = block.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*([{}:;,])\s*/g, '$1').replace(/\s+/g, ' ')
      return stash(compact)
    }
    return stash(block)
  })
  t = t.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, (block) => stash(block))

  // Collapse whitespace between tags
  t = t.replace(/>\s+</g, '><')
  // Collapse whitespace inside opening/self-closing tags
  t = t.replace(/<[^>]+>/g, (tag) =>
    tag
      .replace(/\s+/g, ' ')
      .replace(/\s+>/g, '>')
      .replace(/\s+\/>/g, '/>'),
  )
  // Restore stashed blocks
  t = t.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => saved[Number(i)] ?? '')
  return t.trim()
}

/** Simple readable XML indentation for pretty-printing SVGs. */
function prettyFormatSvg(svg: string): string {
  const minified = minifyPreservingContent(svg)
  const saved: string[] = []
  const stash = (s: string) => {
    const idx = saved.length
    saved.push(s)
    return `\u0000${idx}\u0000`
  }
  const protectedSvg = minified.replace(/<(text|tspan|style|script|title|desc)\b[^>]*>[\s\S]*?<\/\1>/gi, (b) => stash(b))
  const tokens = protectedSvg.split(/(<[^>]+>)/g).filter(Boolean)
  const lines: string[] = []
  let depth = 0

  for (const tok of tokens) {
    if (tok.startsWith('</')) {
      depth = Math.max(0, depth - 1)
      lines.push(`${'  '.repeat(depth)}${tok}`)
    } else if (tok.startsWith('<') && tok.endsWith('/>')) {
      lines.push(`${'  '.repeat(depth)}${tok}`)
    } else if (tok.startsWith('<') && !tok.startsWith('<?') && !tok.startsWith('<!')) {
      lines.push(`${'  '.repeat(depth)}${tok}`)
      depth++
    } else {
      const trimmed = tok.trim()
      if (trimmed) lines.push(`${'  '.repeat(depth)}${trimmed}`)
    }
  }

  return lines.join('\n').replace(/\u0000(\d+)\u0000/g, (_m, i: string) => saved[Number(i)] ?? '')
}
