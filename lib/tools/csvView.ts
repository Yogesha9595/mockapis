import { detectDelimiter, parseCsv } from "./csv"
import { fail, ok, type ToolResult } from "./types"

/**
 * CSV viewer: parses CSV into a table (header row, typed columns) that the
 * viewer sorts and filters, and writes it as a GitHub Markdown table or CSV.
 */

export type DelimiterOption = "auto" | "," | ";" | "\t" | "|"
export type CsvViewOptions = { delimiter?: DelimiterOption; header?: boolean }

export type CsvTable = {
  headers: string[]
  rows: string[][]
  /** Columns where every non-empty cell is a number */
  numeric: boolean[]
  delimiter: string
  /** Rows that had fewer or more fields than the header */
  ragged: number
}

const NAMES: Record<string, string> = { ",": "comma", ";": "semicolon", "\t": "tab", "|": "pipe" }
const NUMBER = /^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?([eE][-+]?\d+)?%?$/

export const toNumber = (s: string): number => Number(s.trim().replace(/,/g, "").replace(/%$/, ""))

export function readCsvTable(input: string, { delimiter = "auto", header = true }: CsvViewOptions = {}): { ok: true; table: CsvTable } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: "Paste CSV data or upload a .csv file first." }
  const d = delimiter === "auto" ? detectDelimiter(input) : delimiter
  const parsed = parseCsv(input, d)
  if (!parsed.ok) return parsed
  const all = parsed.rows
  if (all.length === 0) return { ok: false, error: "The CSV has no rows." }
  const width = Math.max(...all.map((r) => r.length))
  const first = header ? all[0] : []
  const headers = Array.from({ length: width }, (_, i) => (header ? (first[i] ?? "").trim() : "") || `Column ${i + 1}`)
  const body = header ? all.slice(1) : all
  const expected = header ? all[0].length : width
  const ragged = body.filter((r) => r.length !== expected).length
  const rows = body.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""))
  const numeric = headers.map((_, c) => {
    let seen = false
    for (const r of rows) {
      const v = r[c].trim()
      if (!v) continue
      if (!NUMBER.test(v) || !/\d/.test(v)) return false
      seen = true
    }
    return seen
  })
  return { ok: true, table: { headers, rows, numeric, delimiter: d, ragged } }
}

/** Sorts a copy of the rows by one column; numbers numerically, text naturally, empty cells last. */
export function sortRows(rows: string[][], column: number, direction: "asc" | "desc", numeric: boolean): string[][] {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })
  const sign = direction === "asc" ? 1 : -1
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const x = a.r[column]?.trim() ?? "", y = b.r[column]?.trim() ?? ""
      if (!x || !y) return x === y ? a.i - b.i : x ? -1 : 1
      const c = numeric ? toNumber(x) - toNumber(y) : collator.compare(x, y)
      return c === 0 ? a.i - b.i : c * sign
    })
    .map((e) => e.r)
}

/** Rows containing `query` in any cell, ignoring case */
export function filterRows(rows: string[][], query: string): string[][] {
  const q = query.trim().toLocaleLowerCase()
  return q ? rows.filter((r) => r.some((c) => c.toLocaleLowerCase().includes(q))) : rows
}

const mdCell = (s: string) => s.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>").trim()

export function toMarkdownTable(headers: string[], rows: string[][], numeric: boolean[]): string {
  const line = (cells: string[]) => `| ${cells.map(mdCell).join(" | ")} |`
  return [line(headers), `| ${numeric.map((n) => (n ? "---:" : "---")).join(" | ")} |`, ...rows.map(line)].join("\n")
}

export function toCsv(headers: string[], rows: string[][], delimiter = ","): string {
  const q = (s: string) => (s.includes(delimiter) || /["\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  return [headers, ...rows].map((r) => r.map(q).join(delimiter)).join("\n")
}

export function tableSummary(t: CsvTable): string {
  const n = (v: number, one: string, many: string) => `${v.toLocaleString("en-US")} ${v === 1 ? one : many}`
  const parts = [`${n(t.rows.length, "row", "rows")} × ${n(t.headers.length, "column", "columns")}, ${NAMES[t.delimiter] ?? "custom"}-separated.`]
  if (t.ragged) parts.push(`${n(t.ragged, "row has", "rows have")} a different number of fields than the header; missing cells are left empty.`)
  return parts.join(" ")
}

/** Engine action: the table as GitHub Markdown, with a summary note. */
export function csvToMarkdownTable(input: string, options: CsvViewOptions = {}): ToolResult {
  const r = readCsvTable(input, options)
  if (!r.ok) return fail(r.error)
  const t = r.table
  return ok(toMarkdownTable(t.headers, t.rows, t.numeric), tableSummary(t))
}
