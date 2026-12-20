import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const resizeSvg: Tool = {
  id: 'resize-svg',
  title: 'Resize SVG',
  description: 'Change an SVG width, height or viewBox',
  category: 'svg',
  icon: 'resize',
  accept: SVG_ACCEPT,
  action: 'Resize SVGs',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
