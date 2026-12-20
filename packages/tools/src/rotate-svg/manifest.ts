import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const rotateSvg: Tool = {
  id: 'rotate-svg',
  title: 'Rotate & flip SVG',
  description: 'Rotate an SVG by 90°, 180°, 270° or any angle, or flip it horizontally or vertically',
  category: 'svg',
  icon: 'rotate',
  accept: SVG_ACCEPT,
  action: 'Rotate SVGs',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
