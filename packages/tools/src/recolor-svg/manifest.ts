import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const recolorSvg: Tool = {
  id: 'recolor-svg',
  title: 'Recolor SVG',
  description: 'Swap colors, convert to monochrome or currentColor, grayscale or invert an SVG',
  category: 'svg',
  icon: 'filters',
  accept: SVG_ACCEPT,
  action: 'Recolor SVGs',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
