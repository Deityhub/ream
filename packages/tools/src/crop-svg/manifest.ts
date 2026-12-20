import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const cropSvg: Tool = {
  id: 'crop-svg',
  title: 'Crop SVG',
  description: 'Crop an SVG to the area you choose',
  category: 'svg',
  icon: 'crop',
  accept: SVG_ACCEPT,
  action: 'Crop SVG',
  multiple: false,
  minFiles: 1,
  preview: 'none',
  status: 'ready',
}
