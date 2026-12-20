import type { ToolSeo } from './types.ts'

export const svgSeo: Record<string, ToolSeo> = {
  'convert-svg': {
    title: 'Convert SVG to PNG, JPG or WebP | Ream',
    description: 'Rasterize an SVG file to PNG, JPG or WebP at any scale, width or background color. On your device.',
    intro: 'Turn an SVG into a crisp raster picture. Choose PNG, JPG or WebP, pick a scale or pixel size, select a transparent or solid background, preview the result, and download it. Everything runs in your browser.',
    points: ['Rasterize to PNG, JPG or WebP', 'Scale presets, custom width/height and background color', 'Live preview before you download'],
    faq: [
      ['Does converting SVG lose quality?', 'Rasterizing turns the vector drawing into pixels, so it no longer scales without limit. Pick a higher scale (2× or 4×) or pixel width for sharp output.'],
      ['Can I convert many SVGs at once?', 'Yes. Add several SVG files and they are all converted with the same settings, then downloaded together.'],
    ],
  },
  'optimize-svg': {
    title: 'Optimize and minify SVG files | Ream',
    description: 'Strip comments, metadata and editor cruft, round decimals, or pretty-print SVG files. On your device.',
    intro: 'Make an SVG smaller without changing how it looks. Remove comments, metadata, editor data and empty groups, round decimal coordinates, and safely minify whitespace without breaking text or style blocks. Or pretty-print an SVG for reading.',
    points: ['Strip comments, metadata and editor data', 'Round path coordinates safely', 'Minify or pretty-print without breaking text'],
    faq: [
      ['Does optimizing change how the SVG looks?', 'No. Comments, metadata and editor cruft are invisible, and whitespace inside text and style blocks is preserved.'],
      ['Can I keep title and description for accessibility?', 'Yes. Title and description are kept by default unless you choose to remove them.'],
    ],
  },
  'svg-metadata': {
    title: 'View, edit and clean SVG metadata | Ream',
    description: 'Inspect an SVG viewBox, size, colors and elements, edit title/description, or strip metadata. On your device.',
    intro: 'See what is inside an SVG and clean it up in one place. Inspect viewBox, dimensions, element and path counts, colors used, and hidden metadata. Edit or remove title and description elements, and strip comments, metadata blocks or editor data across many files.',
    points: ['Inspect viewBox, dimensions, paths and colors', 'Add or edit title and description', 'Strip comments, metadata and editor data'],
    faq: [
      ['What is the viewBox?', 'The viewBox defines the SVG\'s internal coordinate system and aspect ratio. It tells browsers how to scale the drawing.'],
      ['Can I clean several SVGs at once?', 'Yes. Add multiple SVG files to inspect them and apply the same cleanup settings to all of them.'],
    ],
  },
  'resize-svg': {
    title: 'Resize SVG files: width, height or percent | Ream',
    description: 'Change an SVG\'s width, height or scale it by a percentage, keeping the aspect ratio if you want. On your device.',
    intro: 'Make an SVG bigger or smaller. Set the width and height in pixels, or scale by a percentage, and keep the proportions if you want. Add many SVGs and resize them all the same way, then download them together.',
    points: ['Set the size in pixels or by percentage', 'Keep the aspect ratio, or set both sides', 'Resize many SVGs in one go'],
    faq: [
      ['Does resizing an SVG lose quality?', 'No. SVG is vector, so resizing changes the drawing instructions, not pixels. The result stays sharp at any size.'],
      ['Can I resize only one side?', 'Yes. Turn off "Keep aspect ratio" and set width and height independently, though the drawing may stretch.'],
    ],
  },
  'crop-svg': {
    title: 'Crop SVG files online | Ream',
    description: 'Drag to choose the part of an SVG to keep, then save the cropped SVG. Runs in your browser; nothing is uploaded.',
    intro: 'Cut an SVG down to what matters. Drag a rectangle over the drawing, move and resize it until it is right, and save just that part as a new SVG with a cropped viewBox. Nothing is uploaded.',
    points: ['Drag a rectangle over the drawing', 'Move and resize it until it is right', 'The cropped viewBox keeps the kept area'],
    faq: [
      ['Does cropping reduce the quality?', 'No. SVG is vector, so the kept area stays sharp. Only the viewBox changes to show the part you kept.'],
      ['Is the cropped-away part really gone?', 'Yes. The saved file contains only the area you kept, in its viewBox.'],
    ],
  },
  'rotate-svg': {
    title: 'Rotate and flip SVG files online | Ream',
    description: 'Rotate an SVG by 90°, 180°, 270° or any custom angle, and flip horizontally or vertically. On your device.',
    intro: 'Turn or mirror an SVG without losing sharpness. Pick a preset angle or drag the slider for a custom rotation, flip horizontally or vertically, and Ream updates the viewBox and dimensions automatically.',
    points: ['Rotate 90°, 180°, 270° or any custom angle', 'Flip horizontally or vertically', 'Updates viewBox and size automatically'],
    faq: [
      ['Does rotating an SVG lose quality?', 'No. The drawing is wrapped in a vector transform so it stays sharp at any size.'],
      ['Are the dimensions updated for 90° and 270°?', 'Yes. Width and height swap automatically when you rotate by a quarter turn.'],
    ],
  },
  'recolor-svg': {
    title: 'Recolor SVG files: swap colors, monochrome, invert | Ream',
    description: 'Swap specific colors in an SVG, convert to a single color or currentColor, grayscale or invert. On your device.',
    intro: 'Change the colors in any SVG in seconds. Pick a single color, swap individual swatches one by one, convert icons to currentColor for CSS styling, or apply grayscale and invert effects.',
    points: ['Swap individual colors with pickers', 'Convert to single color or currentColor', 'One-click grayscale and invert'],
    faq: [
      ['What does currentColor do?', 'It replaces fills and strokes with currentColor so the SVG automatically matches the surrounding CSS text color.'],
      ['Can I recolor multiple SVGs at once?', 'Yes. Add many SVG files and apply the same color mode to all of them.'],
    ],
  },
  'svg-to-data-uri': {
    title: 'SVG to Data URI & Base64 encoder | Ream',
    description: 'Convert an SVG into a URL-encoded Data URI, Base64 string, CSS background-image or HTML img tag. On your device.',
    intro: 'Embed SVGs directly in CSS or HTML without extra network requests. Choose URL-encoded (smallest), Base64, ready-to-paste CSS background-image, or an HTML img tag, with optional optimization first.',
    points: ['URL-encoded or Base64 Data URI', 'Ready-to-paste CSS and HTML snippets', 'Optionally optimize SVG before encoding'],
    faq: [
      ['Which is smaller: URL-encoded or Base64?', 'URL-encoded Data URIs are usually smaller and compress better with gzip or Brotli than Base64.'],
      ['Does it keep my file private?', 'Yes. Everything is encoded locally in your browser; nothing is uploaded.'],
    ],
  },
  'svg-to-pdf': {
    title: 'Convert SVG to PDF online | Ream',
    description: 'Turn one or more SVG files into a PDF document with custom page size, margins and resolution. On your device.',
    intro: 'Combine one or more SVGs into a clean PDF. Pick A4, US Letter or fit-to-SVG page sizing, set margins and resolution scale, and pick a background color. All done locally in your browser.',
    points: ['A4, US Letter or fit-to-SVG pages', 'Combine multiple SVGs into one PDF', 'Custom resolution scale and background'],
    faq: [
      ['Can I put multiple SVGs into one PDF?', 'Yes. Add several SVGs and each one becomes a page in the output PDF.'],
      ['What scale should I pick?', '2× is crisp for most screens and print; choose 3× or 4× for large or detailed drawings.'],
    ],
  },
  'sprite-svg': {
    title: 'Merge SVGs into an SVG sprite sheet | Ream',
    description: 'Combine multiple SVG icons into a single sprite file with <symbol> elements. On your device.',
    intro: 'Bundle your SVG icons into one reusable sprite sheet. Each file becomes a <symbol> with a clean, deduplicated ID and its own viewBox, ready to reference with <use href="#icon-name"/>.',
    points: ['Combine many SVGs into one sprite', 'Custom ID prefix with auto-deduplication', 'Optional visual preview row'],
    faq: [
      ['How do I use the sprite sheet?', 'Reference any icon in HTML with <svg><use href="#icon-name"/></svg> using the symbol IDs inside the sprite.'],
      ['What happens if two files have the same name?', 'Ream automatically appends a number (-2, -3, etc.) so every symbol ID stays unique.'],
    ],
  },
  'background-svg': {
    title: 'Add background, padding and border to SVG | Ream',
    description: 'Wrap an SVG with a vector background color, padding, rounded corners and border. On your device.',
    intro: 'Give icons and logos a polished vector frame without rasterizing. Add a solid background color, adjust padding and corner radius, and optionally add a border while keeping the entire file crisp vector markup.',
    points: ['Solid background color and padding', 'Rounded corners and optional border', 'Stays 100% vector with updated viewBox'],
    faq: [
      ['Does this turn my SVG into a PNG?', 'No. It adds a vector <rect> behind your drawing and expands the viewBox, so it stays sharp at any size.'],
      ['Can I make a rounded app-icon badge?', 'Yes. Add 15–20% padding and increase the corner radius slider to create a rounded square frame.'],
    ],
  },
  'inline-styles-svg': {
    title: 'Inline CSS styles inside SVG files | Ream',
    description: 'Convert <style> CSS rules in an SVG into inline style or presentation attributes. On your device.',
    intro: 'Make SVGs portable for email clients, editors and strict web contexts by moving rules from <style> blocks directly onto matching elements as presentation attributes or inline style strings.',
    points: ['Presentation attributes or inline style mode', 'Optionally remove <style> and class attributes', 'Preserves existing inline styles'],
    faq: [
      ['Why inline SVG styles?', 'Some tools and SVG embedders ignore <style> tags or clash on shared class names. Inlining fixes both.'],
      ['Will it overwrite styles already set on an element?', 'No. Existing inline style and presentation attributes keep their values.'],
    ],
  },
  'image-to-svg': {
    title: 'Convert PNG, JPG or WebP image to SVG | Ream',
    description: 'Trace simple logos, icons, QR codes and line art into vector SVG paths. On your device.',
    intro: 'Turn simple raster images into clean, crisp SVG vector paths. Choose Black & white threshold mode for logos and QR codes, or Color mode with adjustable simplification for multi-color pixel and flat art.',
    points: ['Black & white or quantized color tracing', 'Adjustable detail, threshold and invert', 'Compact merged SVG path output'],
    faq: [
      ['What images work best?', 'High-contrast logos, icons, QR codes, signatures and flat illustrations trace best. Photos are better kept as PNG or JPG.'],
      ['How do I make the output smaller?', 'Lower the detail grid size or increase color simplification to merge more pixels into fewer paths.'],
    ],
  },
}
