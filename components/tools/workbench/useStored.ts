"use client"

import { useCallback, useSyncExternalStore } from "react"
import { browserStore } from "@/lib/workbench/storage"

/**
 * A localStorage value as React state. The server render (and hydration) sees
 * null; the stored value appears right after, without a hydration mismatch.
 */
export function useStored(key: string): [string | null, (value: string | null) => boolean] {
  const value = useSyncExternalStore(
    browserStore.subscribe,
    () => browserStore.get(key),
    () => null,
  )
  const set = useCallback(
    (next: string | null) => {
      if (next === null) {
        browserStore.remove(key)
        return true
      }
      return browserStore.set(key, next)
    },
    [key],
  )
  return [value, set]
}
