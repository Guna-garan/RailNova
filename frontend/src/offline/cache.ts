/** A small IndexedDB store for the last information the passenger saw, so it is still there without a connection. */
const DB = 'railnova-offline'
const STORE = 'cache'

export interface Saved { data: unknown; savedAt: number }

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null)
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
  })
}

export async function saveCache(key: string, data: unknown): Promise<void> {
  const db = await open()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ key, data, savedAt: Date.now() })
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); resolve() }
  })
}

export async function loadCache(key: string): Promise<Saved | null> {
  const db = await open()
  if (!db) return null
  return new Promise((resolve) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
    req.onsuccess = () => { db.close(); resolve(req.result ? { data: req.result.data, savedAt: req.result.savedAt } : null) }
    req.onerror = () => { db.close(); resolve(null) }
  })
}

/** Removes everything. Called on sign-out, so the next person on a shared device cannot see saved tickets. */
export async function clearCache(): Promise<void> {
  const db = await open()
  if (!db) return
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); resolve() }
  })
}
