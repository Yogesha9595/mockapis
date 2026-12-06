import { fail, ok, type ToolResult } from "./types"
import { parseJson } from "./json"

/**
 * CSV ⇄ JSON (RFC 4180 CSV: quoted fields, "" for a quote inside quotes,
 * line breaks inside quoted fields). Runs on strings only: no network, no Node APIs.
 */

const DELIMITERS = [",", ";", "\t", "|"] as const
type Delimiter = (typeof DELIMITERS)[number]
const DELIMITER_NAMES: Record<Delimiter, string> = { ",": "comma", ";": "semicolon", "\t": "tab", "|": "pipe" }

/** The delimiter that splits the first line into the most fields (quotes respected); comma on a tie. */
export function detectDelimiter(text: string): Delimiter {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ""
  let best: Delimiter = ","
  let bestCount = 0
  for (const d of DELIMITERS) {
    let count = 0
    let inQuotes = false
    for (const ch of firstLine) {
      if (ch === '"') inQuotes = !inQuotes
      else if (ch === d && !inQuotes) count++
    }
    if (count > bestCount) {
      best = d
      bestCount = count
    }
  }
  return best
}

/** Parse CSV into rows of fields. Errors name the line where an unclosed quote starts. */
export function parseCsv(text: string, delimiter: string): { ok: true; rows: string[][] } | { ok: false; error: string } {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false
  let quoteLine = 0
  let line = 1
  let i = 0
  // A leading byte order mark is not part of the first header
  if (text.charCodeAt(0) === 0xfeff) i = 1

  while (i < text.length) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      if (ch === "\n") line++
      field += ch
      i++
      continue
    }
    if (ch === '"' && field === "") {
      inQuotes = true
      quoteLine = line
      i++
    } else if (ch === delimiter) {
      row.push(field)
      field = ""
      i++
    } else if (ch === "\r" || ch === "\n") {
      row.push(field)
      rows.push(row)
      row = []
      field = ""
      i += ch === "\r" && text[i + 1] === "\n" ? 2 : 1
      line++
    } else {
      field += ch
      i++
    }
  }
  if (inQuotes) return { ok: false, error: `A quoted field that starts on line ${quoteLine} is never closed with ".` }
  if (field !== "" || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  // Drop blank lines (a row with one empty field)
  return { ok: true, rows: rows.filter((r) => !(r.length === 1 && r[0] === "")) }
}

const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/

/** "42" → 42, "true" → true, "null" → null; everything else stays text. Leading zeros stay text ("007"). */
function inferValue(value: string): unknown {
  if (NUMBER.test(value)) {
    const n = Number(value)
    // Keep text when the number can't round-trip exactly (long IDs, card numbers)
    return Number.isSafeInteger(n) || (!Number.isInteger(n) && Number.isFinite(n)) ? n : value
  }
  if (value === "true") return true
  if (value === "false") return false
  if (value === "null") return null
  return value
}

/** CSV with a header row → JSON array of objects (one object per data row). */
export function csvToJson(input: string, { inferTypes = true }: { inferTypes?: boolean } = {}): ToolResult {
  if (!input.trim()) return fail("Enter CSV with a header row first.")
  const delimiter = detectDelimiter(input)
  const parsed = parseCsv(input, delimiter)
  if (!parsed.ok) return fail(parsed.error)
  const [header, ...data] = parsed.rows
  if (!header || header.every((h) => h.trim() === "")) return fail("The first row must contain column names.")

  const seen = new Map<string, number>()
  const keys = header.map((h, i) => {
    const base = h.trim() || `column${i + 1}`
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return n === 1 ? base : `${base}_${n}`
  })

  for (let r = 0; r < data.length; r++) {
    if (data[r].length > keys.length) {
      return fail(`Row ${r + 2} has ${data[r].length} fields but the header has ${keys.length}. Check for an unquoted ${DELIMITER_NAMES[delimiter]} inside a value.`)
    }
  }

  const objects = data.map((row) =>
    Object.fromEntries(keys.map((k, i) => [k, inferTypes ? inferValue(row[i] ?? "") : (row[i] ?? "")]))
  )
  const note = `${objects.length.toLocaleString("en-US")} ${objects.length === 1 ? "row" : "rows"}, ${keys.length} ${keys.length === 1 ? "column" : "columns"}, ${DELIMITER_NAMES[delimiter]}-separated.`
  return ok(JSON.stringify(objects, null, 2), note)
}

/* ---------------- JSON → CSV ---------------- */

/** Nested objects become dotted column names: {"a":{"b":1}} → a.b */
function flatten(value: Record<string, unknown>, prefix = "", out: Record<string, unknown> = {}): Record<string, unknown> {
  for (const [k, v] of Object.entries(value)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v !== null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0) {
      flatten(v as Record<string, unknown>, key, out)
    } else {
      out[key] = v
    }
  }
  return out
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return ""
  if (typeof v === "object") return JSON.stringify(v) // arrays and empty objects stay JSON
  return String(v)
}

function quote(s: string, delimiter: string): string {
  return s.includes('"') || s.includes(delimiter) || s.includes("\n") || s.includes("\r") || /^\s|\s$/.test(s)
    ? `"${s.replace(/"/g, '""')}"`
    : s
}

/** JSON array of objects (or one object) → column names and flattened rows. */
export function jsonTable(input: string): { ok: true; columns: string[]; rows: Record<string, unknown>[] } | { ok: false; error: string } {
  const parsed = parseJson(input)
  if (!parsed.ok) return parsed
  const value = parsed.value
  const items = Array.isArray(value) ? value : [value]
  if (items.length === 0) return { ok: false, error: "The JSON array is empty, so there are no rows to convert." }
  const bad = items.findIndex((x) => x === null || typeof x !== "object" || Array.isArray(x))
  if (bad !== -1) {
    return {
      ok: false,
      error: Array.isArray(value)
        ? `Item ${bad + 1} of the array is not an object. Each row must be an object such as {"name": "Ada"}.`
        : 'Expected an array of objects such as [{"name": "Ada"}], or a single object.',
    }
  }

  const rows = items.map((x) => flatten(x as Record<string, unknown>))
  const columns: string[] = []
  const known = new Set<string>()
  for (const r of rows) {
    for (const k of Object.keys(r)) {
      if (!known.has(k)) {
        known.add(k)
        columns.push(k)
      }
    }
  }
  return { ok: true, columns, rows }
}

const tableNote = (rows: number, columns: number) =>
  `${rows.toLocaleString("en-US")} ${rows === 1 ? "row" : "rows"}, ${columns} ${columns === 1 ? "column" : "columns"}.`

/** JSON array of objects (or one object) → CSV with a header row. */
export function jsonToCsv(input: string, delimiter: "," | ";" | "\t" = ","): ToolResult {
  const table = jsonTable(input)
  if (!table.ok) return fail(table.error)
  const { columns, rows } = table
  const lines = [
    columns.map((c) => quote(c, delimiter)).join(delimiter),
    ...rows.map((r) => columns.map((c) => quote(cell(r[c]), delimiter)).join(delimiter)),
  ]
  return ok(lines.join("\n"), tableNote(rows.length, columns.length))
}

const TSV_ESCAPES: Record<string, string> = { "\t": "\\t", "\n": "\\n", "\r": "\\r", "\\": "\\\\" }

/**
 * JSON → TSV. TSV has no quoting, so a tab, line break or backslash inside a
 * value is written as \t, \n, \r or \\ (the convention of PostgreSQL COPY,
 * MySQL and most TSV readers); every other character is kept as it is.
 */
export function jsonToTsv(input: string): ToolResult {
  const table = jsonTable(input)
  if (!table.ok) return fail(table.error)
  const { columns, rows } = table
  let escaped = 0
  const esc = (s: string) =>
    s.replace(/[\t\n\r\\]/g, (c) => {
      escaped++
      return TSV_ESCAPES[c]
    })
  const lines = [columns.map(esc).join("\t"), ...rows.map((r) => columns.map((c) => esc(cell(r[c]))).join("\t"))]
  const note = tableNote(rows.length, columns.length)
  return ok(lines.join("\n"), escaped ? `${note} ${escaped} tab, line break or backslash ${escaped === 1 ? "character was" : "characters were"} escaped.` : note)
}
