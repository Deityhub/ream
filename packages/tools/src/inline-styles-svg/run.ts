import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { escapeXml, isSvgText, localName, parseAttributes } from '../svg-xml.ts'

export type InlineStylesSvgOptions = {
  mode: 'style' | 'attrs'
  removeStyleTag: boolean
  removeClasses: boolean
}

export const defaultOptions: InlineStylesSvgOptions = {
  mode: 'attrs',
  removeStyleTag: true,
  removeClasses: true,
}

interface Rule {
  selector: string
  props: Record<string, string>
}

function parseCssRules(svg: string): Rule[] {
  const rules: Rule[] = []
  const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(svg)) !== null) {
    const css = m[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]*;/g, '')
    const blockRe = /([^{}]+)\{([^}]*)\}/g
    let bm: RegExpExecArray | null
    while ((bm = blockRe.exec(css)) !== null) {
      const props: Record<string, string> = {}
      for (const decl of bm[2].split(';')) {
        const colon = decl.indexOf(':')
        if (colon === -1) continue
        const k = decl.slice(0, colon).trim().toLowerCase()
        const v = decl.slice(colon + 1).replace(/!important/i, '').trim()
        if (k) props[k] = v
      }
      for (const sel of bm[1].split(',').map((s) => s.trim()).filter(Boolean)) {
        rules.push({ selector: sel, props })
      }
    }
  }
  return rules
}

function matchesSelector(sel: string, tagName: string, attrs: Record<string, string>): boolean {
  const s = sel.trim()
  if (s === '*') return true
  const tagMatch = /^[a-zA-Z][a-zA-Z0-9_-]*/.exec(s)
  if (tagMatch && tagMatch[0].toLowerCase() !== tagName) return false
  const idMatches = s.match(/#[a-zA-Z0-9_-]+/g)
  if (idMatches && !idMatches.every((x) => attrs['id'] === x.slice(1))) return false
  const clsMatches = s.match(/\.[a-zA-Z0-9_-]+/g)
  if (clsMatches) {
    const classes = (attrs['class'] || '').split(/\s+/).filter(Boolean)
    if (!clsMatches.every((x) => classes.includes(x.slice(1)))) return false
  }
  return Boolean(tagMatch || idMatches || clsMatches)
}

export function inlineSvgStyles(text: string, o: InlineStylesSvgOptions): string {
  const rules = parseCssRules(text)
  if (rules.length === 0) return text

  let out = text
  if (o.removeStyleTag) {
    out = out.replace(/<style\b[^>]*>[\s\S]*?<\/style>\s*/gi, '')
  }

  out = out.replace(/<([a-zA-Z][^\s/>]*)([^>]*?)(\/?)>/g, (whole, rawTag: string, rawAttrs: string, slash: string) => {
    const tag = localName(rawTag).toLowerCase()
    if (tag === 'style' || tag === 'script') return whole
    const attrs = parseAttributes(rawAttrs)
    const matched: Record<string, string> = {}
    for (const r of rules) {
      if (matchesSelector(r.selector, tag, attrs)) Object.assign(matched, r.props)
    }
    if (Object.keys(matched).length === 0) return whole

    const nextAttrs: Record<string, string> = { ...attrs }
    if (o.mode === 'attrs') {
      for (const [k, v] of Object.entries(matched)) {
        if (nextAttrs[k] === undefined) nextAttrs[k] = v
      }
    } else {
      const existing: Record<string, string> = {}
      if (nextAttrs['style']) {
        for (const decl of nextAttrs['style'].split(';')) {
          const colon = decl.indexOf(':')
          if (colon !== -1) existing[decl.slice(0, colon).trim().toLowerCase()] = decl.slice(colon + 1).trim()
        }
      }
      const merged = { ...matched, ...existing }
      nextAttrs['style'] = Object.entries(merged).map(([k, v]) => `${k}:${v}`).join(';')
    }
    if (o.removeClasses) delete nextAttrs['class']

    const attrStr = Object.entries(nextAttrs).map(([k, v]) => `${k}="${escapeXml(v)}"`).join(' ')
    return `<${rawTag}${attrStr ? ' ' + attrStr : ''}${slash}>`
  })

  return out
}

export const run: RunFn<InlineStylesSvgOptions> = async (files, options, { progress }) => {
  const o: InlineStylesSvgOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!isSvgText(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const out = inlineSvgStyles(text, o)
    outputs.push({
      name: `${baseName(f.name)}-inlined.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(out),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}
