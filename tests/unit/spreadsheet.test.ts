import { test } from "node:test"
import assert from "node:assert/strict"
import { jsonToExcelPreview, normaliseRows, planSheet, sheetToCsv, sheetToJson } from "@/lib/tools/spreadsheet"

const rows = (r: unknown[][]) => JSON.stringify(r)

test("normaliseRows: dates become ISO strings, unknown values null", () => {
  assert.deepEqual(normaliseRows([[new Date("2026-03-14T00:00:00Z"), new Date("2026-03-14T09:30:00Z"), new Date(NaN), "x", 1, true, undefined, {}]]), [
    ["2026-03-14", "2026-03-14T09:30:00.000Z", null, "x", 1, true, null, null],
  ])
})

test("sheetToJson: header keys, Unicode, blank and repeated headers, empty rows and trailing columns dropped", () => {
  const r = sheetToJson(rows([["Name", "", "Name", null], ["Zoë 👋", 3, "x", null], [null, "", null, null], ["Bob", 4.5, true, ""]]))
  assert.deepEqual(r.ok && JSON.parse(r.output), [
    { Name: "Zoë 👋", column2: 3, Name_2: "x" },
    { Name: "Bob", column2: 4.5, Name_2: true },
  ])
  assert.equal(r.ok && r.note, '2 rows × 3 columns, keyed by the header row. 1 blank header was named column2. Repeated headers were renamed: "Name" → Name_2.')
  const arrays = sheetToJson(rows([["a"], ["b"]]), { header: false, indent: 0 })
  assert.deepEqual(arrays, { ok: true, output: '[["a"],["b"]]', note: "2 rows × 1 column, as arrays." })
})

test("sheetToJson: errors", () => {
  assert.deepEqual(sheetToJson(""), { ok: false, error: "Upload an .xlsx file, or press Load example, to convert a sheet." })
  assert.deepEqual(sheetToJson("{}"), { ok: false, error: "The sheet data must be a JSON array of rows, each an array of cell values." })
  assert.deepEqual(sheetToJson('[[null],[" "]]'), { ok: false, error: "The sheet is empty: no cell has a value." })
})

test("sheetToCsv: RFC 4180 quoting and delimiters", () => {
  assert.deepEqual(sheetToCsv(rows([["a", "b,c"], ['Say "hi"', 1.5], ["line\nbreak", " pad"]])), {
    ok: true,
    output: 'a,"b,c"\n"Say ""hi""",1.5\n"line\nbreak"," pad"',
    note: "3 rows × 2 columns.",
  })
  const semi = sheetToCsv(rows([["Köln", "a,b", "c;d"]]), { delimiter: ";" })
  assert.equal(semi.ok && semi.output, 'Köln;a,b;"c;d"')
  const tab = sheetToCsv(rows([["x\ty", "z"]]), { delimiter: "\t" })
  assert.equal(tab.ok && tab.output, '"x\ty"\tz')
})

test("planSheet: objects flatten to dotted columns; arrays of rows have no header", () => {
  const p = planSheet('[{"id": 1, "who": {"name": "Zoë 🚀"}, "tags": ["a"]}, {"id": 2, "extra": null}]')
  assert.ok(p.ok)
  assert.deepEqual(p.plan.header, ["id", "who.name", "tags", "extra"])
  assert.deepEqual(p.plan.rows, [[1, "Zoë 🚀", '["a"]', null], [2, null, null, null]])
  const r = planSheet('[["a", 1], ["b"]]')
  assert.ok(r.ok && r.plan.header === null && r.plan.rows.length === 2)
})

test("planSheet / preview: errors and limits", () => {
  assert.deepEqual(jsonToExcelPreview("[1, 2]"), {
    ok: false,
    error: 'Item 1 of the array is a number. Use an array of objects, such as [{"name": "Ada"}], or an array of rows, such as [["Ada", 36]].',
  })
  const longCell = planSheet(JSON.stringify([{ a: "x".repeat(32_768) }]))
  assert.deepEqual(longCell, { ok: false, error: "Row 1 has a value longer than 32,767 characters, the most an Excel cell can hold." })
  assert.ok(!jsonToExcelPreview('{"a":}').ok)
})

test("jsonToExcelPreview: escapes pipes and shows at most 20 rows", () => {
  const many = JSON.stringify(Array.from({ length: 25 }, (_, i) => ({ n: i, s: "a|b" })))
  const r = jsonToExcelPreview(many)
  assert.ok(r.ok)
  const lines = r.output.split("\n")
  assert.equal(lines[2], "| 0 | a\\|b |")
  assert.equal(lines.at(-1), "… and 5 more rows")
  assert.equal(r.note, "25 data rows × 2 columns, with a bold header row. Press Download .xlsx to save the file.")
})

test("round trip: write-excel-file → read-excel-file keeps types, Unicode and formula-like text", async () => {
  const { default: writeXlsxFile } = await import("write-excel-file/universal")
  const { default: readXlsxFile } = await import("read-excel-file/universal")
  const planned = planSheet(JSON.stringify([{ name: "Zoë 👋", score: 9.5, ok: true, formula: "=1+1" }]))
  assert.ok(planned.ok && planned.plan.header)
  const data = [planned.plan.header.map((h) => ({ value: h, fontWeight: "bold" as const })), ...planned.plan.rows]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the cell union is wider than the library's overloads accept
  const blob: Blob = await (writeXlsxFile(data as any, {}) as any).toBlob()
  const sheets = await readXlsxFile(await blob.arrayBuffer())
  const r = sheetToJson(JSON.stringify(normaliseRows(sheets[0].data)))
  assert.deepEqual(r.ok && JSON.parse(r.output), [{ name: "Zoë 👋", score: 9.5, ok: true, formula: "=1+1" }])
})
