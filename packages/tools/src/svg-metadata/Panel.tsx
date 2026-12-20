import { useEffect, useState } from 'react'
import { inputClass } from '../fields.tsx'
import { inspectSvg, type SvgInfo } from '../svg-xml.ts'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type SvgMetadataOptions } from './run.ts'

export { defaultOptions }

type Loaded = { file: File; info: SvgInfo | null | 'failed' }

export function Panel({ options: o, onChange, files }: PanelProps<SvgMetadataOptions>) {
  const [loaded, setLoaded] = useState<Loaded[]>([])

  useEffect(() => {
    setLoaded([])
    if (!files.length) return
    let live = true
    files.forEach((file) => {
      setLoaded((l) => [...l, { file, info: null }])
      file.text().then(
        (text) => {
          if (!live) return
          const info = inspectSvg(text)
          setLoaded((l) => l.map((x) => (x.file === file ? { file, info: info ?? 'failed' } : x)))
        },
        () => live && setLoaded((l) => l.map((x) => (x.file === file ? { file, info: 'failed' } : x))),
      )
    })
    return () => { live = false }
  }, [files])

  if (!files.length) {
    return <p className="text-sm text-muted">Add an SVG file to see what it contains.</p>
  }

  const set = (patch: Partial<SvgMetadataOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-5 text-sm">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Set title &amp; description</legend>
        <label className="block space-y-1">
          <span className="text-xs text-muted">Title (leave blank to keep existing)</span>
          <input
            type="text"
            value={o.setTitle}
            disabled={o.removeTitle}
            onChange={(e) => set({ setTitle: e.target.value })}
            placeholder="Accessible title for this SVG"
            className={`${inputClass} w-full disabled:opacity-50`}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs text-muted">Description (leave blank to keep existing)</span>
          <input
            type="text"
            value={o.setDesc}
            disabled={o.removeDesc}
            onChange={(e) => set({ setDesc: e.target.value })}
            placeholder="Short description of what it shows"
            className={`${inputClass} w-full disabled:opacity-50`}
          />
        </label>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Remove from SVG</legend>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={o.removeComments} onChange={() => set({ removeComments: !o.removeComments })} className="mt-0.5" />
          <span>Comments</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={o.removeMetadata} onChange={() => set({ removeMetadata: !o.removeMetadata })} className="mt-0.5" />
          <span>Metadata block</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={o.removeEditorData} onChange={() => set({ removeEditorData: !o.removeEditorData })} className="mt-0.5" />
          <span>Editor data (Inkscape, Sodipodi, Sketch)</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={o.removeXmlDecl} onChange={() => set({ removeXmlDecl: !o.removeXmlDecl })} className="mt-0.5" />
          <span>XML &amp; DOCTYPE declarations</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={o.removeTitle} onChange={() => set({ removeTitle: !o.removeTitle })} className="mt-0.5" />
          <span>Title element</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={o.removeDesc} onChange={() => set({ removeDesc: !o.removeDesc })} className="mt-0.5" />
          <span>Description element</span>
        </label>
      </fieldset>

      <section aria-label="SVG metadata" className="space-y-2">
        <h3 className="text-sm font-medium">What the {files.length === 1 ? 'file contains' : 'files contain'}</h3>
        <ul className="divide-y divide-line rounded-lg border border-line">
          {loaded.map(({ file, info }, i) => {
            const found = info && info !== 'failed' ? info : null
            return (
              <li key={`${file.name}-${i}`} className="p-3 text-sm">
                <span className="block min-w-0 truncate font-medium">{file.name}</span>
                {info === null && <span className="block text-xs text-muted">Reading…</span>}
                {info === 'failed' && <span className="block text-xs text-muted">Can&apos;t read this SVG</span>}
                {found && (
                  <div className="mt-2 space-y-1">
                    {found.viewBox && <Row label="ViewBox" value={found.viewBox} />}
                    {found.width && <Row label="Width" value={found.width} />}
                    {found.height && <Row label="Height" value={found.height} />}
                    {found.preserveAspectRatio && <Row label="Aspect fit" value={found.preserveAspectRatio} />}
                    {found.title && <Row label="Title" value={found.title} />}
                    {found.desc && <Row label="Description" value={found.desc} />}
                    <Row label="Elements" value={`${found.elementCount} (${found.pathCount} paths)`} />
                    <Row label="Colors used" value={String(found.uniqueColors)} />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {found.hasComments && <Badge>Comments</Badge>}
                      {found.hasMetadata && <Badge>Metadata block</Badge>}
                      {found.hasEditorData && <Badge>Editor data</Badge>}
                      {found.hasXmlDecl && <Badge>XML header</Badge>}
                      {found.hasStyle && <Badge>CSS styles</Badge>}
                      {found.hasDefs && <Badge>Defs / gradients</Badge>}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <dl className="grid grid-cols-[minmax(6.5rem,max-content)_minmax(0,1fr)] gap-x-4 gap-y-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate text-sm">{value}</dd>
    </dl>
  )
}

function Badge({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-warning-soft px-2 py-0.5 text-xs text-warning">
      {children}
    </span>
  )
}
