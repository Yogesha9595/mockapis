import { fail, ok, type ToolResult } from "./types"
import { xmlToJson, jsonToXml } from "./xml"
import { csvToJson, jsonToCsv, parseCsv, detectDelimiter } from "./csv"
import { yamlToJson, jsonToYaml } from "./yamlConvert"

/**
 * Conversions between XML, YAML and CSV (and CSV → HTML table).
 * Each one goes through the same parsers as the JSON converters, so XML, CSV
 * and YAML are read with identical rules and errors on every page.
 */

type Delim = "," | ";" | "\t"
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => v !== null && typeof v === "object" && !Array.isArray(v)

/**
 * Find the records in a nested value: step into objects that have a single key
 * holding an object or array (a wrapper such as <catalog> or "users:") until an
 * array is reached. An object with several keys is one record.
 */
function findRows(value: unknown): { ok: true; rows: unknown[]; path: string[] } | { ok: false } {
  const path: string[] = []
  let v = value
  while (isObj(v)) {
    const keys = Object.keys(v)
    if (keys.length !== 1 || v[keys[0]] === null || typeof v[keys[0]] !== "object") break
    path.push(keys[0])
    v = v[keys[0]]
  }
  if (Array.isArray(v)) {
    const key = path[path.length - 1] ?? "value"
    return { ok: true, rows: v.map((x) => (isObj(x) ? x : { [key]: x })), path }
  }
  if (isObj(v)) return { ok: true, rows: [v], path }
  return { ok: false }
}

/** XML row → flat columns: "@id" → id, "#text" → the element's own name, nested elements → dotted names. */
function flattenXml(obj: Obj, prefix = "", out: Obj = {}): Obj {
  for (const [k, v] of Object.entries(obj)) {
    // an attribute keeps its @ when a child element has the same name
    const name = k.startsWith("@") && !(k.slice(1) in obj) ? k.slice(1) : k
    const path = k === "#text" ? prefix || "text" : prefix ? `${prefix}.${name}` : name
    if (isObj(v) && Object.keys(v).length > 0) flattenXml(v, path, out)
    else out[path] = v
  }
  return out
}

const tableNote = (n: number, cols: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "row" : "rows"}, ${cols} ${cols === 1 ? "column" : "columns"}.`

/* ---------------- XML → CSV ---------------- */

export function xmlToCsv(input: string, delimiter: Delim = ","): ToolResult {
  if (!input.trim()) return fail("Paste the XML you want as CSV first.")
  const json = xmlToJson(input)
  if (!json.ok) return json
  const value = JSON.parse(json.output) as Obj
  const found = findRows(value)
  if (!found.ok || found.rows.length === 0) return fail("The XML has no elements that can become rows.")
  const rows = found.rows.map((r) => flattenXml(r as Obj))
  if (rows.every((r) => Object.keys(r).length === 0)) return fail("The row elements are empty, so there are no columns to write.")
  const csv = jsonToCsv(JSON.stringify(rows), delimiter)
  if (!csv.ok) return csv
  const el = found.path[found.path.length - 1] ?? Object.keys(value)[0]
  const where =
    found.path.length >= 2
      ? `Each <${el}> element inside <${found.path[found.path.length - 2]}> became a row`
      : `The <${el}> element became ${rows.length === 1 ? "the only row" : "the rows"}`
  return ok(csv.output, `${where}: ${csv.note}`)
}

/* ---------------- XML → YAML ---------------- */

export async function xmlToYaml(input: string, indent: 2 | 4 = 2): Promise<ToolResult> {
  if (!input.trim()) return fail("Paste the XML you want as YAML first.")
  const json = xmlToJson(input)
  if (!json.ok) return json
  return jsonToYaml(json.output, indent)
}

/* ---------------- YAML → XML ---------------- */

export async function yamlToXml(input: string): Promise<ToolResult> {
  if (!input.trim()) return fail("Paste the YAML you want as XML first.")
  const json = await yamlToJson(input)
  if (!json.ok) return json
  const xml = jsonToXml(json.output)
  if (!xml.ok) return xml
  const notes: string[] = []
  const docs = json.note?.match(/^(\d+) YAML documents/)
  if (docs) notes.push(`${docs[1]} YAML documents, each written as an <item> element.`)
  if (json.note?.includes(".inf")) notes.push(".inf and .nan values became empty elements.")
  if (xml.note) notes.push(xml.note)
  return ok(xml.output, notes.join(" ") || undefined)
}

/* ---------------- YAML → CSV ---------------- */

export async function yamlToCsv(input: string, delimiter: Delim = ","): Promise<ToolResult> {
  if (!input.trim()) return fail("Paste the YAML you want as CSV first.")
  const json = await yamlToJson(input)
  if (!json.ok) return json
  const found = findRows(JSON.parse(json.output))
  if (!found.ok) return fail("A CSV needs a list of mappings, such as - name: Ada, but the YAML is a single value.")
  if (found.rows.length === 0) return fail("The list is empty, so there are no rows to write.")
  const csv = jsonToCsv(JSON.stringify(found.rows), delimiter)
  if (!csv.ok) return csv
  const from = found.path.length ? `Rows taken from the ${found.path.join(".")} list: ` : ""
  return ok(csv.output, `${from}${csv.note}`)
}

/* ---------------- CSV → XML / YAML ---------------- */

export function csvToXml(input: string): ToolResult {
  if (!input.trim()) return fail("Paste CSV with a header row to convert to XML first.")
  const json = csvToJson(input, { inferTypes: false })
  if (!json.ok) return json
  const rows = JSON.parse(json.output) as unknown[]
  const xml = jsonToXml(JSON.stringify({ rows: { row: rows } }))
  if (!xml.ok) return xml
  return ok(xml.output, [json.note, xml.note].filter(Boolean).join(" "))
}

export async function csvToYaml(input: string, typed = true): Promise<ToolResult> {
  if (!input.trim()) return fail("Paste CSV with a header row to convert to YAML first.")
  const json = csvToJson(input, { inferTypes: typed })
  if (!json.ok) return json
  const yaml = await jsonToYaml(json.output)
  if (!yaml.ok) return yaml
  return ok(yaml.output, json.note)
}

/* ---------------- CSV → HTML table ---------------- */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const cellHtml = (s: string) => esc(s).replace(/\r?\n/g, "<br>")

export function csvToHtml(input: string, header = true): ToolResult {
  if (!input.trim()) return fail("Paste the CSV you want as an HTML table first.")
  const delimiter = detectDelimiter(input)
  const parsed = parseCsv(input, delimiter)
  if (!parsed.ok) return fail(parsed.error)
  const rows = parsed.rows.filter((r) => !(r.length === 1 && r[0] === ""))
  if (rows.length === 0) return fail("Paste the CSV you want as an HTML table first.")
  const width = Math.max(...rows.map((r) => r.length))
  const pad = (r: string[]) => [...r, ...Array<string>(width - r.length).fill("")]
  const tr = (r: string[], tag: "th" | "td", p: string) => [`${p}<tr>`, ...pad(r).map((c) => `${p}  <${tag}>${cellHtml(c)}</${tag}>`), `${p}</tr>`]
  const [head, ...body] = header ? rows : [null, ...rows]
  const lines = ["<table>"]
  if (head) lines.push("  <thead>", ...tr(head, "th", "    "), "  </thead>")
  lines.push("  <tbody>", ...body.flatMap((r) => tr(r as string[], "td", "    ")), "  </tbody>", "</table>")
  const short = rows.filter((r) => r.length < width).length
  const note = `${tableNote(body.length, width)}${header ? " The first row became the header." : ""}${short ? ` ${short} short ${short === 1 ? "row was" : "rows were"} padded with empty cells.` : ""}`
  return ok(lines.join("\n"), note)
}
