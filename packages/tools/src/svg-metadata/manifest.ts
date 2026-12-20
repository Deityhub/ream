import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const svgMetadata: Tool = {
  id: 'svg-metadata',
  title: 'SVG metadata',
  description: 'View and clean SVG metadata: remove comments, metadata block, title and description',
  category: 'svg',
  icon: 'info',
  accept: SVG_ACCEPT,
  action: 'Clean SVGs',
  multiple: true,
  minFiles: 1,
  preview: 'none',
  status: 'ready',
}
