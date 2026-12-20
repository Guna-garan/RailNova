interface Option { value: string; label: string }

/** A group of radio buttons with a visible group label, for small either-or choices. */
export function Choice({ name, legend, value, onChange, options }: { name: string; legend: string; value: string; onChange: (v: string) => void; options: Option[] }) {
  return (
    <fieldset>
      <legend className="mb-2 text-base font-medium text-ink">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((o) => (
          <label key={o.value} className={`inline-flex min-h-[52px] cursor-pointer items-center gap-3 rounded-full border px-5 text-base font-medium ${value === o.value ? 'border-brand bg-raised text-ink' : 'border-line text-muted'}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="h-5 w-5 accent-[var(--c-brand)]" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
