import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const backgroundSvg: Tool = {
  id: 'background-svg',
  title: 'SVG background & border',
  description: 'Add a vector background color, padding, rounded corners or border to an SVG',
  category: 'svg',
  icon: 'watermark',
  accept: SVG_ACCEPT,
  action: 'Apply background',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
