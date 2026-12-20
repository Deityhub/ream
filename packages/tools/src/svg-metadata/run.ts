import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { escapeXml, findRootSvgTag, isSvgText } from '../svg-xml.ts'

export type SvgMetadataOptions = {
  removeComments: boolean
  removeMetadata: boolean
  removeTitle: boolean
  removeDesc: boolean
  removeEditorData: boolean
  removeXmlDecl: boolean
  setTitle: string
  setDesc: string
}

export const defaultOptions: SvgMetadataOptions = {
  removeComments: false,
  removeMetadata: false,
  removeTitle: false,
  removeDesc: false,
  removeEditorData: false,
  removeXmlDecl: false,
  setTitle: '',
  setDesc: '',
}

export const run: RunFn<SvgMetadataOptions> = async (files, options, { progress }) => {
  const o: SvgMetadataOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!isSvgText(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const cleaned = cleanAndEditSvgMetadata(text, o)
    outputs.push({
      name: `${baseName(f.name)}-cleaned.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(cleaned),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}

export function cleanAndEditSvgMetadata(text: string, o: SvgMetadataOptions): string {
  let t = text
  if (o.removeXmlDecl) {
    t = t.replace(/<\?xml[\s\S]*?\?>\s*/gi, '')
    t = t.replace(/<!DOCTYPE[\s\S]*?>\s*/gi, '')
  }
  if (o.removeComments) t = t.replace(/<!--[\s\S]*?-->/g, '')
  if (o.removeMetadata) {
    t = t.replace(/<metadata\b[^>]*>[\s\S]*?<\/metadata>/gi, '')
    t = t.replace(/<metadata\b[^>]*\/>/gi, '')
  }
  if (o.removeEditorData) {
    t = t.replace(/<(?:sodipodi|inkscape|rdf|cc|dc|sketch|adobe):[a-zA-Z0-9_-]+\b[^>]*>[\s\S]*?<\/(?:sodipodi|inkscape|rdf|cc|dc|sketch|adobe):[a-zA-Z0-9_-]+>/gi, '')
    t = t.replace(/<(?:sodipodi|inkscape|rdf|cc|dc|sketch|adobe):[a-zA-Z0-9_-]+\b[^>]*\/>/gi, '')
    t = t.replace(/\s+(?:inkscape|sodipodi|sketch):[a-zA-Z0-9_-]+=(?:"[^"]*"|'[^']*')/gi, '')
    t = t.replace(/\s+xmlns:(?:inkscape|sodipodi|sketch|dc|cc|rdf|i|x|a|ns\d*)=(?:"[^"]*"|'[^']*')/gi, '')
    t = t.replace(/\s+data-name=(?:"[^"]*"|'[^']*')/gi, '')
  }

  // Title: either remove or replace/insert
  const newTitle = o.setTitle.trim()
  if (o.removeTitle) {
    t = t.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    t = t.replace(/<title\b[^>]*\/>/gi, '')
  } else if (newTitle) {
    t = upsertChildElement(t, 'title', newTitle)
  }

  // Desc: either remove or replace/insert
  const newDesc = o.setDesc.trim()
  if (o.removeDesc) {
    t = t.replace(/<desc\b[^>]*>[\s\S]*?<\/desc>/gi, '')
    t = t.replace(/<desc\b[^>]*\/>/gi, '')
  } else if (newDesc) {
    t = upsertChildElement(t, 'desc', newDesc)
  }

  return t
}

function upsertChildElement(svg: string, tag: 'title' | 'desc', value: string): string {
  const escaped = escapeXml(value)
  const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'i')
  if (re.test(svg)) {
    return svg.replace(re, `<${tag}>${escaped}</${tag}>`)
  }
  const root = findRootSvgTag(svg)
  if (!root || root.selfClosing) return svg
  return `${svg.slice(0, root.end)}<${tag}>${escaped}</${tag}>${svg.slice(root.end)}`
}
