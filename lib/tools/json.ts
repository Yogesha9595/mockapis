import { fail, ok, sizeNote, type ToolResult } from "./types"

/** Parse JSON, turning the engine's error into a message with line/column. */
export function parseJson(input: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: "Enter some JSON first." }
  try {
    return { ok: true, value: JSON.parse(input) }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, error: `Invalid JSON: ${withLineColumn(input, message)}` }
  }
}

/**
 * JS engines differ: some report "at position N", some "line X column Y",
 * and V8 reports nothing for "Unexpected token" errors. Always add a
 * line/column, locating the error ourselves when the engine doesn't.
 */
function withLineColumn(input: string, message: string): string {
  // V8 echoes (part of) the input, sometimes prefixed with "...": drop it first,
  // so text inside the input can't be mistaken for a position
  const short = message.replace(/,\s*(\.\.\.)?"[\s\S]*" is not valid JSON$/, "")
  if (/line \d+ column \d+/.test(short)) return short
  const match = /at position (\d+)/.exec(short)
  const pos = match ? Number(match[1]) : findJsonErrorOffset(input)
  if (pos === null) return short
  const before = input.slice(0, pos).split("\n")
  return `${short} (line ${before.length} column ${before[before.length - 1].length + 1})`
}

/** Offset of the first JSON syntax error, or null if the text is valid. */
export function findJsonErrorOffset(text: string): number | null {
  let i = 0
  const ws = () => { while (i < text.length && " \t\n\r".includes(text[i])) i++ }
  const literal = (word: string) => {
    for (const ch of word) { if (text[i] !== ch) throw i; i++ }
  }
  const string = () => {
    i++ // opening quote
    while (i < text.length) {
      const ch = text[i]
      if (ch === '"') { i++; return }
      if (ch < " ") throw i
      if (ch === "\\") {
        i++
        if (text[i] === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 1, i + 5))) throw i
          i += 5
        } else if ('"\\/bfnrt'.includes(text[i] ?? "")) i++
        else throw i
      } else i++
    }
    throw i
  }
  const number = () => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i))
    if (!m) throw i
    i += m[0].length
  }
  const value = (): void => {
    ws()
    const ch = text[i]
    if (ch === "{") {
      i++; ws()
      if (text[i] === "}") { i++; return }
      for (;;) {
        ws()
        if (text[i] !== '"') throw i
        string(); ws()
        if (text[i] !== ":") throw i
        i++; value(); ws()
        if (text[i] === ",") { i++; continue }
        if (text[i] === "}") { i++; return }
        throw i
      }
    }
    if (ch === "[") {
      i++; ws()
      if (text[i] === "]") { i++; return }
      for (;;) {
        value(); ws()
        if (text[i] === ",") { i++; continue }
        if (text[i] === "]") { i++; return }
        throw i
      }
    }
    if (ch === '"') return string()
    if (ch === "t") return literal("true")
    if (ch === "f") return literal("false")
    if (ch === "n") return literal("null")
    return number()
  }
  try {
    value(); ws()
    return i < text.length ? i : null
  } catch (pos) {
    return typeof pos === "number" ? pos : null
  }
}

export type JsonErrorLocation = {
  line: number
  column: number
  /** Part of the failing line around the error */
  excerpt: string
  /** Position of the error inside `excerpt` */
  caret: number
}

/** Where a parseJson() error message points to, with the text around it; null when it names no position. */
export function jsonErrorLocation(input: string, error: string): JsonErrorLocation | null {
  const match = [...error.matchAll(/line (\d+) column (\d+)/g)].pop()
  if (!match) return null
  const line = Number(match[1])
  const column = Number(match[2])
  const text = (input.split("\n")[line - 1] ?? "").replace(/\r$/, "")
  const start = Math.max(0, column - 1 - 30)
  return { line, column, excerpt: text.slice(start, start + 60).replace(/\t/g, " "), caret: column - 1 - start }
}

/** Short message after minifying, with UTF-8 sizes. */
export function minifyNote(input: string, output: string): string {
  const bytes = (s: string) => new TextEncoder().encode(s).length
  return bytes(output) < bytes(input) ? sizeNote(input, output) : "Minified. The output is not smaller than the input."
}

function describe(value: unknown): string {
  if (Array.isArray(value)) return `an array with ${value.length} item${value.length === 1 ? "" : "s"}`
  if (value === null) return "null"
  if (typeof value === "object") {
    const n = Object.keys(value as object).length
    return `an object with ${n} key${n === 1 ? "" : "s"}`
  }
  return `a ${typeof value}`
}

/** JSON.stringify is recursive: thousands of nested levels overflow its stack. */
function serialize(value: unknown, indent?: number | string): ToolResult {
  try {
    return ok(JSON.stringify(value, null, indent))
  } catch {
    return fail("This JSON is valid, but nested too deeply for the browser to write it out.")
  }
}

/** indent: number of spaces, or "\t" for tabs (passed to JSON.stringify) */
export function formatJson(input: string, indent: number | string = 2): ToolResult {
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  return serialize(parsed.value, indent)
}

export function minifyJson(input: string): ToolResult {
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  return serialize(parsed.value)
}

export function validateJson(input: string): ToolResult {
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  return ok(`✓ Valid JSON — ${describe(parsed.value)}.`)
}
