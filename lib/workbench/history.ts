/**
 * "Recent inputs": the last few inputs of a tool, kept only in this browser
 * (localStorage, see storage.ts). Pure functions over the stored JSON string.
 */

export const HISTORY_LIMIT = 10
/** Inputs larger than this (UTF-8 bytes) are not saved, so localStorage doesn't fill up. */
export const MAX_HISTORY_ENTRY_BYTES = 200 * 1024

/** Tools whose input often holds tokens or credentials: saving starts switched off. */
export const HISTORY_OFF_BY_DEFAULT: ReadonlySet<string> = new Set(["jwt-decoder", "base64-encoder", "base64-decoder"])

export type HistoryEntry = { input: string; savedAt: number }

export type AddResult =
  | { saved: true; entries: HistoryEntry[] }
  | { saved: false; reason: "empty" | "too-large"; entries: HistoryEntry[] }

export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data
      .filter((e): e is HistoryEntry => !!e && typeof e === "object" && typeof e.input === "string" && typeof e.savedAt === "number")
      .slice(0, HISTORY_LIMIT)
  } catch {
    return []
  }
}

export function serializeHistory(entries: HistoryEntry[]): string {
  return JSON.stringify(entries)
}

export function utf8Bytes(text: string): number {
  // Fast path: even if every UTF-16 unit took 3 bytes, it would fit
  if (text.length * 3 <= MAX_HISTORY_ENTRY_BYTES) return text.length * 3
  return new TextEncoder().encode(text).length
}

/** New list with `input` first; an identical earlier entry moves to the top instead of repeating. */
export function addToHistory(entries: HistoryEntry[], input: string, now = Date.now()): AddResult {
  if (input.trim() === "") return { saved: false, reason: "empty", entries }
  if (input.length > MAX_HISTORY_ENTRY_BYTES || utf8Bytes(input) > MAX_HISTORY_ENTRY_BYTES) {
    return { saved: false, reason: "too-large", entries }
  }
  const rest = entries.filter((e) => e.input !== input)
  return { saved: true, entries: [{ input, savedAt: now }, ...rest].slice(0, HISTORY_LIMIT) }
}

/** Whether saving is on for a tool, from the stored "1"/"0" flag or the tool's default. */
export function historyEnabled(slug: string, storedFlag: string | null): boolean {
  if (storedFlag === "1") return true
  if (storedFlag === "0") return false
  return !HISTORY_OFF_BY_DEFAULT.has(slug)
}

/** One-line preview of an entry for the list. */
export function historyPreview(input: string, max = 80): string {
  const flat = input.slice(0, max * 4).replace(/\s+/g, " ").trim()
  const chars = Array.from(flat)
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : flat
}
