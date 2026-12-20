import type { Tool } from '@ream/core'
import { mergePdf } from './merge-pdf/manifest.ts'
import { splitPdf } from './split-pdf/manifest.ts'
import { watermark } from './watermark/manifest.ts'
import { imagesToPdf } from './images-to-pdf/manifest.ts'
import { resizeImage } from './resize-image/manifest.ts'
import { convertImage } from './convert-image/manifest.ts'
import { rotateImage } from './rotate-image/manifest.ts'
import { cropImage } from './crop-image/manifest.ts'
import { mergeImages } from './merge-images/manifest.ts'
import { pageNumbers } from './page-numbers/manifest.ts'
import { cropPdf } from './crop-pdf/manifest.ts'
import { redactPdf } from './redact-pdf/manifest.ts'
import { fillPdfForm } from './fill-pdf-form/manifest.ts'
import { editPdf } from './edit-pdf/manifest.ts'
import { metadata } from './metadata/manifest.ts'
import { extractImages } from './extract-images/manifest.ts'
import { compressImage } from './compress-image/manifest.ts'
import { animatedGif } from './animated-gif/manifest.ts'
import { imageMetadata } from './image-metadata/manifest.ts'
import { compressPdf } from './compress-pdf/manifest.ts'
import { protectPdf } from './protect-pdf/manifest.ts'
import { unlockPdf } from './unlock-pdf/manifest.ts'
import { signPdf } from './sign-pdf/manifest.ts'
import { watermarkImage } from './watermark-image/manifest.ts'
import { blurImage } from './blur-image/manifest.ts'
import { filtersImage } from './filters-image/manifest.ts'
import { meme } from './meme/manifest.ts'
import { bookmarksPdf } from './bookmarks-pdf/manifest.ts'
import { organizePdf } from './organize-pdf/manifest.ts'
import { repairPdf } from './repair-pdf/manifest.ts'
import { pdfToText } from './pdf-to-text/manifest.ts'
import { pdfToImage } from './pdf-to-image/manifest.ts'
import { pdfToExcel } from './pdf-to-excel/manifest.ts'
import { pdfToWord } from './pdf-to-word/manifest.ts'
import { pdfToPowerpoint } from './pdf-to-powerpoint/manifest.ts'
import { powerpointToPdf } from './powerpoint-to-pdf/manifest.ts'
import { excelToPdf } from './excel-to-pdf/manifest.ts'
import { wordToPdf } from './word-to-pdf/manifest.ts'
import { convertSvg } from './convert-svg/manifest.ts'
import { optimizeSvg } from './optimize-svg/manifest.ts'
import { svgMetadata } from './svg-metadata/manifest.ts'
import { resizeSvg } from './resize-svg/manifest.ts'
import { cropSvg } from './crop-svg/manifest.ts'
import { rotateSvg } from './rotate-svg/manifest.ts'
import { recolorSvg } from './recolor-svg/manifest.ts'
import { svgToDataUri } from './svg-to-data-uri/manifest.ts'
import { svgToPdf } from './svg-to-pdf/manifest.ts'
import { spriteSvg } from './sprite-svg/manifest.ts'
import { backgroundSvg } from './background-svg/manifest.ts'
import { inlineStylesSvg } from './inline-styles-svg/manifest.ts'
import { imageToSvg } from './image-to-svg/manifest.ts'

export const tools: Tool[] = [
  mergePdf,
  splitPdf,
  imagesToPdf,
  pdfToImage,
  pdfToWord,
  pdfToExcel,
  pdfToPowerpoint,
  wordToPdf,
  excelToPdf,
  powerpointToPdf,
  watermark,
  pageNumbers,
  cropPdf,
  redactPdf,
  fillPdfForm,
  editPdf,
  metadata,
  extractImages,
  compressPdf,
  protectPdf,
  unlockPdf,
  signPdf,
  organizePdf,
  pdfToText,
  bookmarksPdf,
  repairPdf,
  resizeImage,
  convertImage,
  rotateImage,
  cropImage,
  mergeImages,
  compressImage,
  animatedGif,
  imageMetadata,
  watermarkImage,
  blurImage,
  filtersImage,
  meme,
  convertSvg,
  optimizeSvg,
  svgMetadata,
  resizeSvg,
  cropSvg,
  rotateSvg,
  recolorSvg,
  svgToDataUri,
  svgToPdf,
  spriteSvg,
  backgroundSvg,
  inlineStylesSvg,
  imageToSvg,
]

export const findTool = (id: string) => tools.find((t) => t.id === id)
