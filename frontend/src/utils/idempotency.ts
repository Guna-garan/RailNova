/** A fresh key per attempt. Retrying the same attempt reuses it, so the server never repeats the action. */
export function newKey(): string {
  const c = globalThis.crypto
  if (c && 'randomUUID' in c) return c.randomUUID()
  return Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('')
}
