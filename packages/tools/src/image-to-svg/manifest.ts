import type { Tool } from '@ream/core'
import { IMAGE_ACCEPT } from '../image-formats.ts'

export const imageToSvg: Tool = {
  id: 'image-to-svg',
  title: 'Image to SVG',
  description: 'Trace simple PNG, JPG or WebP logos, QR codes and line art into vector SVG paths',
  category: 'svg',
  icon: 'image',
  accept: IMAGE_ACCEPT,
  action: 'Vectorize images',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
