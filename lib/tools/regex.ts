import { fail, ok, type ToolResult } from "./types"

/**
 * Regex tester: runs a JavaScript regular expression against a text and lists
 * every match with its position and capture groups, or previews a replacement.
 *
 * In the browser this runs inside a Web Worker (regex.worker.ts) so that a
 * pattern with catastrophic backtracking can be stopped; the function itself
 * is pure and synchronous.
 */

export const REGEX_FLAGS = ["g", "i", "m", "s", "u"] as const
const LISTED = 500 // matches described in the details
const HIGHLIGHTED = 10_000 // matches marked in the text

export type RegexRequest = { pattern: string; flags: string; text: string; replacement?: string }
export type RegexResponse =
  | {
      ok: true
      /** Match details (one block per match) */
      details: string
      note: string
      /** [start, end) of each match, for highlighting */
      spans: [number, number][]
      /** Text after replacement, when a replacement was given */
      replaced?: string
      /** Flags really used (a pasted /…/flags literal overrides the toggles) */
      flags: string
    }
  | { ok: false; error: string }

/** "/\d+/gi" → pattern and flags; anything else is a bare pattern */
export function splitLiteral(raw: string): { pattern: string; flags: string | null } {
  const m = /^\/([\s\S]+)\/([dgimsuvy]*)$/.exec(raw.trim())
  return m ? { pattern: m[1], flags: m[2] } : { pattern: raw, flags: null }
}

const show = (s: string) => JSON.stringify(s)

/** Name of each capture group in order (null when unnamed), read from the pattern source */
export function groupNames(source: string): (string | null)[] {
  const names: (string | null)[] = []
  let inClass = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (c === "\\") {
      i++
      continue
    }
    if (inClass) {
      if (c === "]") inClass = false
      continue
    }
    if (c === "[") inClass = true
    else if (c === "(") {
      if (source[i + 1] !== "?") names.push(null)
      else {
        const named = /^\?<([^=!>][^>]*)>/.exec(source.slice(i + 1))
        if (named) names.push(named[1])
      }
    }
  }
  return names
}

export function runRegex({ pattern: rawPattern, flags: toggles, text, replacement }: RegexRequest): RegexResponse {
  if (!rawPattern) return { ok: false, error: "Enter a regular expression first." }
  const literal = splitLiteral(rawPattern)
  const flags = [...new Set(literal.flags ?? toggles)].join("")
  let re: RegExp
  try {
    re = new RegExp(literal.pattern, flags)
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }

  const spans: [number, number][] = []
  const blocks: string[] = []
  const names = groupNames(literal.pattern)
  let count = 0
  const describe = (m: RegExpExecArray) => {
    const end = m.index + m[0].length
    if (spans.length < HIGHLIGHTED) spans.push([m.index, end])
    if (count < LISTED) {
      const lines = [`${count + 1}. ${show(m[0])} at ${m.index}–${end}`]
      for (let g = 1; g < m.length; g++) {
        lines.push(`   ${names[g - 1] ?? g}: ${m[g] === undefined ? "(no match)" : show(m[g])}`)
      }
      blocks.push(lines.join("\n"))
    }
    count++
  }

  if (re.global) {
    for (const m of text.matchAll(re)) describe(m as RegExpExecArray)
  } else {
    const m = re.exec(text)
    if (m) describe(m)
  }

  const plural = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "match" : "matches"}`
  const notes: string[] = [count === 0 ? "No matches." : `${plural(count)}.`]
  if (!re.global && count > 0) notes.push("Without the g flag only the first match is found.")
  if (literal.flags !== null) notes.push(`Flags taken from the /…/${literal.flags} literal.`)
  if (count > LISTED) blocks.push(`…and ${(count - LISTED).toLocaleString("en-US")} more`)

  const result: RegexResponse = { ok: true, details: blocks.join("\n"), note: notes.join(" "), spans, flags }
  if (replacement !== undefined && replacement !== "") result.replaced = text.replace(re, replacement)
  return result
}

/* ---------------- engine wrappers (tests and worked examples) ---------------- */

export function testRegex(pattern: string, text: string | undefined, flags: string): ToolResult {
  if (text === undefined || text === "") return fail("Enter the text to test the pattern against.")
  const r = runRegex({ pattern, flags, text })
  if (!r.ok) return fail(r.error)
  return ok(r.details || "No matches.", r.note)
}

export function replaceRegex(pattern: string, text: string | undefined, flags: string, replacement: string): ToolResult {
  if (text === undefined || text === "") return fail("Enter the text to test the pattern against.")
  const r = runRegex({ pattern, flags, text, replacement })
  if (!r.ok) return fail(r.error)
  return ok(r.replaced ?? text, replaceNote(r.note))
}

/** "3 matches. …" → "Replaced 3 matches. …" */
export const replaceNote = (note: string) =>
  note.replace(/^([\d,]+ match(?:es)?)\./, "Replaced $1.").replace(/^No matches\./, "No matches, so the text is unchanged.")
