import { test } from "node:test"
import assert from "node:assert/strict"
import { csvToMarkdownTable, filterRows, readCsvTable, sortRows, toCsv, toMarkdownTable } from "@/lib/tools/csvView"

const table = (input: string, opts = {}) => {
  const r = readCsvTable(input, opts)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.table
}

test("csv viewer: headers, delimiter detection and numeric columns", () => {
  const t = table('name;price;note\nTea;"1,234.50";x\nCoffee;-3;\nCake;12%;y')
  assert.equal(t.delimiter, ";")
  assert.deepEqual(t.headers, ["name", "price", "note"])
  assert.deepEqual(t.numeric, [false, true, false])
  assert.deepEqual(t.rows[0], ["Tea", "1,234.50", "x"])
  assert.equal(t.ragged, 0)
})

test("csv viewer: no header row, blank headers and ragged rows", () => {
  const plain = table("a,1\nb,2", { header: false })
  assert.deepEqual(plain.headers, ["Column 1", "Column 2"])
  assert.equal(plain.rows.length, 2)
  const t = table("id,,city\n1,x\n2,y,Paris,extra")
  assert.deepEqual(t.headers, ["id", "Column 2", "city", "Column 4"])
  assert.deepEqual(t.rows, [["1", "x", "", ""], ["2", "y", "Paris", "extra"]])
  assert.equal(t.ragged, 2)
  assert.deepEqual(table("v\n2024-01-05\n007").numeric, [false])
})

test("csv viewer: sorting numbers, natural text and empty cells", () => {
  const rows = [["10"], ["9"], [""], ["1,000"], ["-2.5"]]
  assert.deepEqual(sortRows(rows, 0, "asc", true).flat(), ["-2.5", "9", "10", "1,000", ""])
  assert.deepEqual(sortRows(rows, 0, "desc", true).flat(), ["1,000", "10", "9", "-2.5", ""])
  assert.deepEqual(sortRows([["item10"], ["Item2"], ["éclair"], ["apple"]], 0, "asc", false).flat(), ["apple", "éclair", "Item2", "item10"])
})

test("csv viewer: filtering is case-insensitive across cells, with Unicode", () => {
  const rows = [["Café ☕", "Paris"], ["Tea", "LONDON"], ["Мир 🚀", "Kyiv"]]
  assert.deepEqual(filterRows(rows, "london"), [rows[1]])
  assert.deepEqual(filterRows(rows, "CAFÉ"), [rows[0]])
  assert.deepEqual(filterRows(rows, "🚀"), [rows[2]])
  assert.equal(filterRows(rows, "  ").length, 3)
})

test("csv viewer: Markdown and CSV output", () => {
  assert.equal(toMarkdownTable(["a", "n"], [["x|y", "1"], ["two\nlines", "2"]], [false, true]), "| a | n |\n| --- | ---: |\n| x\\|y | 1 |\n| two<br>lines | 2 |")
  assert.equal(toCsv(["a", "b"], [['say "hi"', "1,5"], [" pad", "ok"]]), 'a,b\n"say ""hi""","1,5"\n" pad",ok')
  const r = csvToMarkdownTable("city\tpop\nOslo\t709000\nBergen\t291000")
  assert.deepEqual(r, {
    ok: true,
    output: "| city | pop |\n| --- | ---: |\n| Oslo | 709000 |\n| Bergen | 291000 |",
    note: "2 rows × 2 columns, tab-separated.",
  })
})

test("csv viewer: invalid input", () => {
  assert.deepEqual(csvToMarkdownTable("  "), { ok: false, error: "Paste CSV data or upload a .csv file first." })
  assert.deepEqual(csvToMarkdownTable('a,b\n"open,1'), { ok: false, error: 'A quoted field that starts on line 2 is never closed with ".' })
  assert.deepEqual(csvToMarkdownTable("\n\n"), { ok: false, error: "Paste CSV data or upload a .csv file first." })
  const ragged = csvToMarkdownTable("a,b\n1")
  assert.ok(ragged.ok && ragged.note === "1 row × 2 columns, comma-separated. 1 row has a different number of fields than the header; missing cells are left empty.")
})
