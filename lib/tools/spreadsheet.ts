import { fail, ok, type ToolResult } from "./types"
import { parseJson } from "./json"
import { jsonTable } from "./csv"

/**
 * Excel ⇄ JSON / CSV, the pure part. Reading and writing the .xlsx file itself
 * happens in the browser (components/tools/SpreadsheetWorkbench.tsx, with
 * read-excel-file and write-excel-file); these functions work on the cells.
 *
 * The read tools take one sheet as a JSON array of rows, each row an array of
 * cells (string, number, boolean or null), which is what the file reader
 * returns once dates are written as ISO strings by normaliseRows().
 */

export type Cell = string | number | boolean | null

/** Excel's own limits */
const MAX_ROWS = 1_048_576
const MAX_COLUMNS = 16_384
const MAX_CELL_TEXT = 32_767

const n = (v: number, one: string, many: string) => `${v.toLocaleString("en-US")} ${v === 1 ? one : many}`

/** Cells from read-excel-file → plain values. A date at midnight UTC becomes YYYY-MM-DD, any other date a full ISO timestamp. */
export function normaliseRows(rows: readonly (readonly unknown[])[]): Cell[][] {
  return rows.map((row) =>
    row.map((c): Cell => {
      if (c instanceof Date) {
        if (isNaN(c.getTime())) return null
        const iso = c.toISOString()
        return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso
      }
      if (typeof c === "string" || typeof c === "number" || typeof c === "boolean") return c
      return null
    }),
  )
}

/** Parse the engine input (a JSON array of row arrays) and drop empty rows and empty trailing columns */
function readRows(input: string): { ok: true; rows: Cell[][]; width: number } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: "Upload an .xlsx file, or press Load example, to convert a sheet." }
  const parsed = parseJson(input)
  if (!parsed.ok || !Array.isArray(parsed.value) || !parsed.value.every(Array.isArray)) {
    return { ok: false, error: "The sheet data must be a JSON array of rows, each an array of cell values." }
  }
  const isEmpty = (c: unknown) => c === null || c === undefined || (typeof c === "string" && c.trim() === "")
  const rows = (parsed.value as unknown[][])
    .map((r) => r.map((c): Cell => (typeof c === "string" || typeof c === "number" || typeof c === "boolean" ? c : null)))
    .filter((r) => !r.every(isEmpty))
  if (rows.length === 0) return { ok: false, error: "The sheet is empty: no cell has a value." }
  let width = 0
  for (const r of rows) for (let i = r.length - 1; i >= width; i--) if (!isEmpty(r[i])) { width = i + 1; break }
  return { ok: true, rows: rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null)), width }
}

/** Header cells → unique keys: blank ones become column3, repeated ones name_2 */
function headerKeys(header: Cell[]): { keys: string[]; notes: string[] } {
  const keys: string[] = []
  const seen = new Map<string, number>()
  const blank: string[] = []
  const renamed: string[] = []
  header.forEach((c, i) => {
    let key = c === null ? "" : String(c).trim()
    if (!key) {
      key = `column${i + 1}`
      blank.push(key)
    }
    const count = seen.get(key) ?? 0
    seen.set(key, count + 1)
    if (count > 0) {
      renamed.push(`"${key}" → ${key}_${count + 1}`)
      key = `${key}_${count + 1}`
    }
    keys.push(key)
  })
  const notes: string[] = []
  if (blank.length) notes.push(`${n(blank.length, "blank header was", "blank headers were")} named ${blank.join(", ")}.`)
  if (renamed.length) notes.push(`Repeated headers were renamed: ${renamed.join(", ")}.`)
  return { keys, notes }
}

/** One sheet → JSON: an array of objects keyed by the first row, or an array of row arrays */
export function sheetToJson(input: string, { header = true, indent = 2 }: { header?: boolean; indent?: number | string } = {}): ToolResult {
  const read = readRows(input)
  if (!read.ok) return fail(read.error)
  const { rows, width } = read
  if (!header) return ok(JSON.stringify(rows, null, indent), `${n(rows.length, "row", "rows")} × ${n(width, "column", "columns")}, as arrays.`)
  const [first, ...data] = rows
  const { keys, notes } = headerKeys(first)
  const objects = data.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])))
  return ok(JSON.stringify(objects, null, indent), [`${n(objects.length, "row", "rows")} × ${n(width, "column", "columns")}, keyed by the header row.`, ...notes].join(" "))
}

/** One sheet → CSV (RFC 4180 quoting), every row including the first */
export function sheetToCsv(input: string, { delimiter = "," }: { delimiter?: "," | ";" | "\t" } = {}): ToolResult {
  const read = readRows(input)
  if (!read.ok) return fail(read.error)
  const quote = (c: Cell) => {
    const s = c === null ? "" : String(c)
    return s.includes(delimiter) || /["\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = read.rows.map((r) => r.map(quote).join(delimiter)).join("\n")
  return ok(csv, `${n(read.rows.length, "row", "rows")} × ${n(read.width, "column", "columns")}.`)
}

/* ---------------- JSON → Excel ---------------- */

export type SheetPlan = { header: string[] | null; rows: Cell[][]; notes: string[] }

/**
 * JSON → the cells of one sheet. An array of objects (or one object) becomes a
 * header row plus one row per object, with nested objects as dotted columns
 * (as in JSON to CSV); an array of arrays is written row by row. Arrays and
 * objects inside a cell are written as JSON text.
 */
export function planSheet(input: string): { ok: true; plan: SheetPlan } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: 'Paste a JSON array of objects, such as [{"name": "Ada"}], to convert it to Excel.' }
  const parsed = parseJson(input)
  if (!parsed.ok) return parsed
  const toCell = (v: unknown): Cell => {
    if (v === null || v === undefined) return null
    if (typeof v === "number") return Number.isFinite(v) ? v : String(v)
    if (typeof v === "string" || typeof v === "boolean") return v
    return JSON.stringify(v)
  }
  const value = parsed.value
  let plan: SheetPlan
  if (Array.isArray(value) && value.length > 0 && value.every(Array.isArray)) {
    plan = { header: null, rows: (value as unknown[][]).map((r) => r.map(toCell)), notes: ["Each inner array became one row; there is no header row."] }
  } else {
    if (Array.isArray(value)) {
      const bad = value.findIndex((x) => x === null || typeof x !== "object")
      if (bad !== -1) {
        return { ok: false, error: `Item ${bad + 1} of the array is ${value[bad] === null ? "null" : `a ${typeof value[bad]}`}. Use an array of objects, such as [{"name": "Ada"}], or an array of rows, such as [["Ada", 36]].` }
      }
    }
    const table = jsonTable(input)
    if (!table.ok) return table
    plan = { header: table.columns, rows: table.rows.map((r) => table.columns.map((c) => toCell(r[c]))), notes: [] }
  }
  const total = plan.rows.length + (plan.header ? 1 : 0)
  const width = Math.max(plan.header?.length ?? 0, ...plan.rows.map((r) => r.length))
  if (total > MAX_ROWS) return { ok: false, error: `That is ${n(total, "row", "rows")}; an Excel sheet holds at most 1,048,576.` }
  if (width > MAX_COLUMNS) return { ok: false, error: `That is ${n(width, "column", "columns")}; an Excel sheet holds at most 16,384.` }
  const long = plan.rows.findIndex((r) => r.some((c) => typeof c === "string" && c.length > MAX_CELL_TEXT))
  if (long !== -1) return { ok: false, error: `Row ${long + 1} has a value longer than 32,767 characters, the most an Excel cell can hold.` }
  const nested = plan.rows.some((r) => r.some((c) => typeof c === "string" && /^[[{]/.test(c))) && plan.header !== null
  if (nested) plan.notes.push("Arrays inside a value were written as JSON text.")
  return { ok: true, plan }
}

/** Text preview of the sheet that will be written (the engine's output for JSON to Excel) */
export function jsonToExcelPreview(input: string): ToolResult {
  const planned = planSheet(input)
  if (!planned.ok) return fail(planned.error)
  const { header, rows, notes } = planned.plan
  const width = Math.max(header?.length ?? 0, ...rows.map((r) => r.length))
  const md = (c: Cell) => (c === null ? "" : String(c)).replace(/\|/g, "\\|").replace(/\r?\n/g, " ")
  const line = (cells: Cell[]) => `| ${Array.from({ length: width }, (_, i) => md(cells[i] ?? null)).join(" | ")} |`
  const shown = rows.slice(0, 20)
  const lines = [
    ...(header ? [line(header), `| ${Array(width).fill("---").join(" | ")} |`] : []),
    ...shown.map(line),
    ...(rows.length > shown.length ? [`… and ${n(rows.length - shown.length, "more row", "more rows")}`] : []),
  ]
  const summary = `${n(rows.length, header ? "data row" : "row", header ? "data rows" : "rows")} × ${n(width, "column", "columns")}${header ? ", with a bold header row" : ""}. Press Download .xlsx to save the file.`
  return ok(lines.join("\n"), [summary, ...notes].join(" "))
}
