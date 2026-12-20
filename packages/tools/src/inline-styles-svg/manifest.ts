import type { Tool } from '@ream/core'
import { SVG_ACCEPT } from '../svg-common.ts'

export const inlineStylesSvg: Tool = {
  id: 'inline-styles-svg',
  title: 'Inline SVG styles',
  description: 'Convert CSS <style> rules inside an SVG into inline style or presentation attributes',
  category: 'svg',
  icon: 'clean',
  accept: SVG_ACCEPT,
  action: 'Inline styles',
  multiple: true,
  minFiles: 1,
  preview: 'live',
  status: 'ready',
}
