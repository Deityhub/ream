import { RangeField } from '../fields.tsx'
import type { PanelProps } from '../panels.ts'
import { defaultOptions, type OptimizeSvgOptions } from './run.ts'

export { defaultOptions }

export function Panel({ options: o, onChange }: PanelProps<OptimizeSvgOptions>) {
  const set = (patch: Partial<OptimizeSvgOptions>) => onChange({ ...o, ...patch })
  const check = (key: keyof OptimizeSvgOptions, label: string, hint?: string) => (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={Boolean(o[key])}
        onChange={(e) => set({ [key]: e.target.checked })}
        className="mt-0.5"
      />
      <span>
        <span>{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  )

  return (
    <div className="space-y-4 text-sm">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Cleanup</legend>
        {check('removeComments', 'Remove comments')}
        {check('removeMetadata', 'Remove metadata block')}
        {check('removeEditorData', 'Remove editor data', 'Strips Inkscape, Sodipodi, Sketch and Adobe metadata')}
        {check('removeXmlDecl', 'Remove XML & DOCTYPE declarations')}
        {check('removeEmptyGroups', 'Remove empty groups and defs')}
        {check('removeTitle', 'Remove title element', 'Keep checked off to preserve accessibility')}
        {check('removeDesc', 'Remove description element')}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Numbers</legend>
        {check('roundNumbers', 'Round decimal numbers', 'Shortens path and coordinate decimals without visible loss')}
        {o.roundNumbers && (
          <RangeField
            label="Decimal places"
            min={0}
            max={4}
            value={o.precision}
            onChange={(precision) => set({ precision })}
          />
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Formatting</legend>
        {check('collapseWhitespace', 'Minify whitespace', 'Preserves spacing inside text, style and script elements')}
        {check('pretty', 'Pretty-print instead of minify', 'Indents tags neatly for reading or editing')}
      </fieldset>
    </div>
  )
}
