import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'
import { defaultPrefs, useAccessibility } from '../store/accessibility'
import { useOffline } from '../offline/status'
import { queryClient } from '../services/queryClient'

// The whole suite runs in parallel, so a busy machine can take longer than the
// one-second default to paint a result. Waiting longer avoids false failures.
configure({ asyncUtilTimeout: 3000 })

// jsdom does not implement modal dialogs, so give it the two methods the app uses.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
}

// Vitest does not expose globals, so Testing Library cannot clean up on its own.
afterEach(() => {
  cleanup()
  queryClient.clear()
  useAccessibility.setState({ prefs: defaultPrefs, theme: 'light' })
  document.documentElement.classList.remove('theme-dark')
  useOffline.setState({ online: true, cachedAt: null })
  document.documentElement.lang = 'en'
})
