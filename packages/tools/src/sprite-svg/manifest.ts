import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const spriteSvg: Tool = {
  id: 'sprite-svg',
  title: 'SVG sprite sheet',
  description: 'Combine multiple SVG icons into one sprite file using <symbol> elements',
  category: 'svg',
  icon: 'merge',
  accept: SVG_ACCEPT,
  action: 'Build sprite',
  multiple: true,
  minFiles: 2,
  preview: 'live',
  status: 'ready',
}
