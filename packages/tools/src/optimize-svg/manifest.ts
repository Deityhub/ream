import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const optimizeSvg: Tool = {
  id: 'optimize-svg',
  title: 'Optimize SVG',
  description: 'Minify an SVG: strip comments, whitespace and metadata',
  category: 'svg',
  icon: 'compress',
  accept: SVG_ACCEPT,
  action: 'Optimize SVGs',
  multiple: true,
  minFiles: 1,
  preview: 'manual',
  status: 'ready',
}
