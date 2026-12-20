import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const convertSvg: Tool = {
  id: 'convert-svg',
  title: 'Convert SVG',
  description: 'Rasterize an SVG to PNG, JPG or WebP',
  category: 'svg',
  icon: 'image',
  accept: SVG_ACCEPT,
  action: 'Convert SVGs',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
