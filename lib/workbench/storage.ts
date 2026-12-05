/**
 * Small key/value store over localStorage for the tool workbench.
 *
 * - Every storage access is wrapped in try/catch: private windows, blocked site
 *   data and full quotas must never break a tool.
 * - Values also live in memory, so settings still work for the current page
 *   when the browser refuses to store them.
 * - Subscribers are notified on writes (and on "storage" events from other tabs),
 *   which lets React read values with useSyncExternalStore.
 */

export type StorageBackend = Pick<Storage, "getItem" | "setItem" | "removeItem">

export type KeyValueStore = {
  get(key: string): string | null
  /** Returns false when the value could only be kept in memory */
  set(key: string, value: string): boolean
  remove(key: string): void
  subscribe(listener: () => void): () => void
}

export function createStore(getBackend: () => StorageBackend | null): KeyValueStore {
  const memory = new Map<string, string | null>()
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((l) => l())

  const backend = (): StorageBackend | null => {
    try {
      return getBackend()
    } catch {
      return null
    }
  }

  return {
    get(key) {
      if (memory.has(key)) return memory.get(key) ?? null
      try {
        return backend()?.getItem(key) ?? null
      } catch {
        return null
      }
    },
    set(key, value) {
      memory.set(key, value)
      let stored = false
      try {
        const b = backend()
        if (b) {
          b.setItem(key, value)
          stored = true
        }
      } catch {
        stored = false
      }
      notify()
      return stored
    },
    remove(key) {
      memory.set(key, null)
      try {
        backend()?.removeItem(key)
      } catch {
        /* nothing to do */
      }
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      // Another tab changed storage: forget our cached copy and re-read
      const onStorage = (e: StorageEvent) => {
        if (e.key === null) memory.clear()
        else memory.delete(e.key)
        listener()
      }
      if (typeof window !== "undefined") window.addEventListener("storage", onStorage)
      return () => {
        listeners.delete(listener)
        if (typeof window !== "undefined") window.removeEventListener("storage", onStorage)
      }
    },
  }
}

/** The browser's localStorage, or null on the server or when access throws. */
export const browserStore: KeyValueStore = createStore(() =>
  typeof window === "undefined" ? null : window.localStorage,
)

/** Storage keys used by the workbench, in one place. */
export const storageKeys = {
  history: (slug: string) => `dul:history:${slug}`,
  historyEnabled: (slug: string) => `dul:history-enabled:${slug}`,
  options: (slug: string) => `dul:options:${slug}`,
}
