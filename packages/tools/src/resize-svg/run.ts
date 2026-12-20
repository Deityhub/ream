import { UserError, type FileData, type RunFn } from '@ream/core'
import { baseName } from '../names.ts'
import { formatNum, getSvgDimensions, removeRootAttr, setRootAttr } from '../svg-xml.ts'

export type ResizeSvgUnit = 'px' | 'pt' | 'none'

export type ResizeSvgOptions = {
  mode: 'pixels' | 'percent'
  width: number
  height: number
  percent: number
  keepAspect: boolean
  ensureViewBox: boolean
  unit: ResizeSvgUnit
  preserveAspectRatio: '' | 'xMidYMid meet' | 'xMidYMid slice' | 'none'
}

export const defaultOptions: ResizeSvgOptions = {
  mode: 'percent',
  width: 0,
  height: 0,
  percent: 100,
  keepAspect: true,
  ensureViewBox: true,
  unit: 'px',
  preserveAspectRatio: '',
}

export const run: RunFn<ResizeSvgOptions> = async (files, options, { progress }) => {
  const o: ResizeSvgOptions = { ...defaultOptions, ...options }
  const outputs: FileData[] = []
  for (const [i, f] of files.entries()) {
    const text = new TextDecoder().decode(f.bytes)
    const dims = getSvgDimensions(text, 300)
    if (!dims) {
      throw new UserError(`${f.name}: doesn't look like a valid SVG file.`)
    }
    const resized = resizeSvgText(text, o)
    outputs.push({
      name: `${baseName(f.name)}-resized.svg`,
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode(resized),
    })
    progress((i + 1) / files.length)
  }
  return outputs
}

export function resizeSvgText(text: string, o: ResizeSvgOptions): string {
  const dims = getSvgDimensions(text, 300)
  if (!dims) return text

  const curW = dims.width
  const curH = dims.height
  const aspect = curH > 0 ? curW / curH : 1

  let targetW: number
  let targetH: number

  if (o.mode === 'percent') {
    const pct = Number.isFinite(o.percent) && o.percent > 0 ? o.percent : 100
    const scale = pct / 100
    targetW = curW * scale
    targetH = curH * scale
  } else {
    const reqW = Number.isFinite(o.width) && o.width > 0 ? o.width : 0
    const reqH = Number.isFinite(o.height) && o.height > 0 ? o.height : 0
    if (reqW > 0 && reqH > 0) {
      targetW = reqW
      targetH = o.keepAspect ? reqW / aspect : reqH
    } else if (reqW > 0) {
      targetW = reqW
      targetH = o.keepAspect ? reqW / aspect : curH
    } else if (reqH > 0) {
      targetH = reqH
      targetW = o.keepAspect ? reqH * aspect : curW
    } else {
      targetW = curW
      targetH = curH
    }
  }

  targetW = Math.max(1, Math.round(targetW * 100) / 100)
  targetH = Math.max(1, Math.round(targetH * 100) / 100)

  let t = text
  // Ensure viewBox exists so changing width/height scales the vector content instead of cropping it
  if (o.ensureViewBox && !dims.viewBox) {
    t = setRootAttr(t, 'viewBox', `0 0 ${formatNum(curW, 2)} ${formatNum(curH, 2)}`)
  }

  const suffix = o.unit === 'none' ? '' : o.unit
  t = setRootAttr(t, 'width', `${formatNum(targetW, 2)}${suffix}`)
  t = setRootAttr(t, 'height', `${formatNum(targetH, 2)}${suffix}`)

  if (o.preserveAspectRatio) {
    t = setRootAttr(t, 'preserveAspectRatio', o.preserveAspectRatio)
  } else if (o.preserveAspectRatio === '' && dims.preserveAspectRatio && !o.keepAspect) {
    t = removeRootAttr(t, 'preserveAspectRatio')
  }

  return t
}
