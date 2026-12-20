import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const svgToDataUri: Tool = {
  id: 'svg-to-data-uri',
  title: 'SVG to Data URI',
  description: 'Encode an SVG as a URL-encoded Data URI, Base64, CSS background-image or HTML img tag',
  category: 'svg',
  icon: 'text',
  accept: SVG_ACCEPT,
  action: 'Encode SVGs',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
