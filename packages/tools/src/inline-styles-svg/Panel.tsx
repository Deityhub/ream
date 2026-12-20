import type { PanelProps } from '../panels.ts'
import { defaultOptions, type InlineStylesSvgOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange }: PanelProps<InlineStylesSvgOptions>) {
  const set = (patch: Partial<InlineStylesSvgOptions>) => onChange({ ...o, ...patch })

  return (
    <div className="space-y-4 text-sm">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Write styles as</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="inline-mode" checked={o.mode === 'attrs'} onChange={() => set({ mode: 'attrs' })} />
          Presentation attributes (<code>fill="..."</code>)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="inline-mode" checked={o.mode === 'style'} onChange={() => set({ mode: 'style' })} />
          Inline style attribute (<code>style="fill:..."</code>)
        </label>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Cleanup</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={o.removeStyleTag} onChange={(e) => set({ removeStyleTag: e.target.checked })} />
          Remove &lt;style&gt; blocks
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={o.removeClasses} onChange={(e) => set({ removeClasses: e.target.checked })} />
          Remove class attributes
        </label>
      </fieldset>
    </div>
  )
}
