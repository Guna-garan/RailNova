import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { useDebounced } from '../hooks/useDebounced'
import { useT } from '../i18n/useT'
import { searchStations } from '../services/trains'
import type { Station } from '../types/api'
import { stationLabel } from '../utils/format'

interface Props {
  id: string
  label: string
  value: Station | null
  onChange: (s: Station | null) => void
  error?: string
}

/** Accessible station search: a combobox with a listbox of suggestions, fully keyboard operable. */
export function StationPicker({ id, label, value, onChange, error }: Props) {
  const listId = useId()
  const t = useT()
  const [text, setText] = useState(value ? stationLabel(value) : '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  // Keep the text in step when the parent changes the value (for example, the swap button).
  useEffect(() => { setText(value ? stationLabel(value) : '') }, [value])

  const term = useDebounced(text.trim(), 200)
  const showing = open && term.length > 0 && !(value && term === stationLabel(value))
  const { data = [], isFetching } = useQuery({
    queryKey: ['stations', term],
    queryFn: () => searchStations(term),
    enabled: showing,
  })

  const options = showing ? data : []
  const status = !showing ? '' : isFetching ? 'Searching stations.' : options.length ? `${options.length} stations found. Use the up and down arrow keys to choose.` : 'No stations found.'
  const errorId = error ? `${id}-error` : undefined

  function choose(s: Station) {
    onChange(s)
    setText(stationLabel(s))
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault(); setOpen(true)
      setActive((a) => (options.length ? (a + 1) % options.length : -1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (options.length ? (a <= 0 ? options.length - 1 : a - 1) : -1))
    } else if (e.key === 'Enter' && open && active >= 0 && options[active]) {
      e.preventDefault(); choose(options[active])
    } else if (e.key === 'Escape') {
      setOpen(false); setActive(-1)
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1 block text-base font-medium text-ink">{label}</label>
      <input
        id={id}
        role="combobox"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        autoComplete="off"
        className="field"
        placeholder={t('search.hint')}
        value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); if (value) onChange(null) }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={`${label} suggestions`}
        hidden={options.length === 0}
        className="absolute z-30 mt-2 max-h-72 w-full overflow-auto rounded-2xl border border-line bg-surface p-1 shadow-xl"
      >
        {options.map((s, i) => (
          <li
            key={s.code}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={i === active}
            className={`cursor-pointer rounded-xl px-4 py-3 text-base ${i === active ? 'bg-brand text-on-brand' : 'text-ink hover:bg-raised'}`}
            onMouseDown={(e) => { e.preventDefault(); choose(s) }}
          >
            <span className="font-medium">{s.name}</span> <span className="opacity-80">{s.code}</span>
          </li>
        ))}
      </ul>
      <div className="sr-only" role="status" aria-live="polite">{status}</div>
      {error && (
        <p id={errorId} className="mt-2 text-sm font-medium text-danger"><span className="sr-only">Error: </span>{error}</p>
      )}
    </div>
  )
}
