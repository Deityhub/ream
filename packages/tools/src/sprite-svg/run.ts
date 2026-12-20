import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { findRootSvgTag, formatNum, getSvgDimensions } from '../svg-xml.ts'

export type SpriteSvgOptions = {
  prefix: string
  includeUsagePreview: boolean
}

export const defaultOptions: SpriteSvgOptions = {
  prefix: 'icon-',
  includeUsagePreview: false,
}

const slug = (name: string) =>
  baseName(name)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'icon'

export function buildSvgSprite(items: { name: string; text: string }[], o: SpriteSvgOptions): string {
  const symbols: string[] = []
  const usedIds = new Set<string>()
  const prefix = o.prefix || ''

  for (const item of items) {
    const root = findRootSvgTag(item.text)
    const dims = getSvgDimensions(item.text, 24)
    if (!root || !dims || root.selfClosing) continue
    const closeIdx = item.text.lastIndexOf('</')
    if (closeIdx === -1 || closeIdx < root.end) continue

    let id = `${prefix}${slug(item.name)}`
    let n = 2
    while (usedIds.has(id)) id = `${prefix}${slug(item.name)}-${n++}`
    usedIds.add(id)

    const vb = dims.viewBox ?? { x: 0, y: 0, width: dims.width, height: dims.height }
    const vbAttr = `${formatNum(vb.x, 2)} ${formatNum(vb.y, 2)} ${formatNum(vb.width, 2)} ${formatNum(vb.height, 2)}`
    const inner = item.text.slice(root.end, closeIdx).trim()
    symbols.push(`  <symbol id="${id}" viewBox="${vbAttr}">\n    ${inner}\n  </symbol>`)
  }

  if (symbols.length === 0) {
    throw new UserError('None of the added files contained a valid SVG.')
  }

  if (o.includeUsagePreview) {
    const ids = [...usedIds]
    const cell = 64
    const totalW = ids.length * cell
    const uses = ids.map((id, i) => `  <use href="#${id}" x="${i * cell + 8}" y="8" width="${cell - 16}" height="${cell - 16}"/>`)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${cell}">\n<defs>\n${symbols.join('\n')}\n</defs>\n${uses.join('\n')}\n</svg>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols.join('\n')}\n</svg>`
}

export const run: RunFn<SpriteSvgOptions> = async (files, options, { progress }) => {
  const o: SpriteSvgOptions = { ...defaultOptions, ...options }
  const items = files.map((f) => ({ name: f.name, text: new TextDecoder().decode(f.bytes) }))
  const sprite = buildSvgSprite(items, o)
  progress(1)
  return [{ name: 'sprite.svg', type: 'image/svg+xml', bytes: new TextEncoder().encode(sprite) }]
}
