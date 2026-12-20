import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { defaultOptions as optDefaults, optimizeSvg } from '../optimize-svg/run.ts'
import { isSvgText } from '../svg-xml.ts'

export type DataUriFormat = 'uri' | 'base64' | 'css' | 'img'

export type SvgToDataUriOptions = {
  format: DataUriFormat
  optimizeFirst: boolean
}

export const defaultOptions: SvgToDataUriOptions = {
  format: 'uri',
  optimizeFirst: true,
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

export function encodeSvgDataUri(svgText: string, o: SvgToDataUriOptions, alt = ''): string {
  const src = o.optimizeFirst ? optimizeSvg(svgText, optDefaults) : svgText.trim()
  let uri: string
  if (o.format === 'base64') {
    uri = `data:image/svg+xml;base64,${toBase64(new TextEncoder().encode(src))}`
  } else {
    const encoded = encodeURIComponent(src)
      .replace(/%20/g, ' ')
      .replace(/%3D/g, '=')
      .replace(/%3A/g, ':')
      .replace(/%2F/g, '/')
      .replace(/'/g, '%27')
    uri = `data:image/svg+xml,${encoded}`
  }
  if (o.format === 'css') return `background-image: url("${uri}");`
  if (o.format === 'img') return `<img src="${uri}" alt="${alt.replace(/"/g, '&quot;')}" />`
  return uri
}

export const run: RunFn<SvgToDataUriOptions> = async (files, options, { progress }) => {
  const o: SvgToDataUriOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    if (!isSvgText(text)) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const name = baseName(f.name)
    const encoded = encodeSvgDataUri(text, o, name)
    const ext = o.format === 'css' ? 'css' : o.format === 'img' ? 'html' : 'txt'
    outputs.push({
      name: `${name}-data-uri.${ext}`,
      type: 'text/plain',
      bytes: new TextEncoder().encode(encoded),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}
