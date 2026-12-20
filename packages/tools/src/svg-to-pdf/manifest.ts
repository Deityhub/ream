import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const svgToPdf: Tool = {
  id: 'svg-to-pdf',
  title: 'SVG to PDF',
  description: 'Turn one or more SVG files into a PDF document',
  category: 'svg',
  icon: 'pdf',
  accept: SVG_ACCEPT,
  action: 'Create PDF',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
