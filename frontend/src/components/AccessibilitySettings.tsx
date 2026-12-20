import { LANGUAGES, type Lang } from '../i18n/messages'
import { useT } from '../i18n/useT'
import { useAccessibility } from '../store/accessibility'
import { speechOutputSupported } from '../voice/speech'

export function AccessibilitySettings() {
  const t = useT()
  const { prefs, setPref, theme, setTheme } = useAccessibility()
  const options = [
    { key: 'largeText', label: t('a11y.largeText'), help: t('a11y.largeTextHelp') },
    { key: 'highContrast', label: t('a11y.highContrast'), help: t('a11y.highContrastHelp') },
    { key: 'reducedMotion', label: t('a11y.reducedMotion'), help: t('a11y.reducedMotionHelp') },
  ] as const
  const box = 'mt-1 h-6 w-6 shrink-0 accent-[var(--c-brand)]'
  return (
    <fieldset className="card">
      <legend className="px-2 font-display text-lg font-bold text-ink">{t('a11y.display')}</legend>
      <ul className="mt-2 space-y-5">
        {options.map((o) => (
          <li key={o.key} className="flex items-start gap-4">
            <input id={`pref-${o.key}`} type="checkbox" className={box} checked={prefs[o.key]} aria-describedby={`pref-${o.key}-help`} onChange={(e) => setPref(o.key, e.target.checked)} />
            <div>
              <label htmlFor={`pref-${o.key}`} className="block text-base font-medium text-ink">{o.label}</label>
              <p id={`pref-${o.key}-help`} className="text-sm text-muted">{o.help}</p>
            </div>
          </li>
        ))}
        <li className="flex items-start gap-4">
          <input id="pref-lightTheme" type="checkbox" className={box} checked={theme === 'light'} aria-describedby="pref-lightTheme-help" onChange={(e) => setTheme(e.target.checked ? 'light' : 'dark')} />
          <div>
            <label htmlFor="pref-lightTheme" className="block text-base font-medium text-ink">{t('a11y.lightTheme')}</label>
            <p id="pref-lightTheme-help" className="text-sm text-muted">{t('a11y.lightThemeHelp')}</p>
          </div>
        </li>
        <li>
          <label htmlFor="pref-language" className="mb-1 block text-base font-medium text-ink">{t('a11y.language')}</label>
          <select id="pref-language" className="field max-w-xs" value={prefs.language} onChange={(e) => setPref('language', e.target.value as Lang)}>
            {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </li>
        {speechOutputSupported() && (
          <>
            <li className="flex items-start gap-4">
              <input id="pref-readAloud" type="checkbox" className={box} checked={prefs.textToSpeech} aria-describedby="pref-readAloud-help" onChange={(e) => setPref('textToSpeech', e.target.checked)} />
              <div>
                <label htmlFor="pref-readAloud" className="block text-base font-medium text-ink">{t('a11y.readAloud')}</label>
                <p id="pref-readAloud-help" className="text-sm text-muted">{t('a11y.readAloudHelp')}</p>
              </div>
            </li>
            <li>
              <label htmlFor="pref-rate" className="mb-1 block text-base font-medium text-ink">{t('a11y.speechRate')}: {prefs.speechRate.toFixed(1)}</label>
              <input id="pref-rate" type="range" min="0.5" max="2" step="0.1" value={prefs.speechRate} className="h-8 w-full max-w-xs accent-[var(--c-brand)]"
                     aria-valuetext={`${prefs.speechRate.toFixed(1)} times normal speed`} onChange={(e) => setPref('speechRate', Number(e.target.value))} />
            </li>
          </>
        )}
      </ul>
    </fieldset>
  )
}
