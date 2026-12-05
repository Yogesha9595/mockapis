import { test } from "node:test"
import assert from "node:assert/strict"
import { jsonToCsv, jsonToTsv } from "@/lib/tools/csv"
import { validateXml } from "@/lib/tools/xmlValidate"
import { formatCode } from "@/lib/tools/codeFormat"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: ToolResult) => {
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const err = (r: ToolResult) => {
  assert.ok(!r.ok, "expected an error")
  return r.error
}

/* ---------------- JSON → TSV ---------------- */

test("json → tsv: columns, nesting, Unicode and empty cells", () => {
  const tsv = out(jsonToTsv('[{"name":"Zoë 🚀","a":{"b":1}},{"name":"Ada","extra":null,"list":[1,2]}]'))
  assert.equal(tsv, 'name\ta.b\textra\tlist\nZoë 🚀\t1\t\t\nAda\t\t\t[1,2]')
  assert.equal(out(jsonToTsv('{"x":"comma, and \\"quotes\\""}')), 'x\ncomma, and "quotes"')
})

test("json → tsv: tabs, line breaks and backslashes are escaped, one row per object", () => {
  const r = jsonToTsv(JSON.stringify([{ "col\tname": "a\tb\r\nc\\d" }]))
  assert.equal(out(r), "col\\tname\na\\tb\\r\\nc\\\\d")
  assert.ok(r.ok && /5 tab, line break or backslash characters were escaped/.test(r.note ?? ""))
  for (const line of out(r).split("\n")) assert.equal(line.split("\t").length, 1)
})

test("json → tsv: invalid input matches the CSV converter's errors", () => {
  for (const bad of ["", "[]", "[1]", "42", "{'a':1}"]) assert.equal(err(jsonToTsv(bad)), err(jsonToCsv(bad)), bad)
})

/* ---------------- XML validator ---------------- */

test("xml validator: summary of a valid document", () => {
  const r = out(validateXml('﻿<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><g><use xlink:href="#a"/></g><text>Grüße 👋 &#x1F680; &amp;</text></svg>'))
  assert.match(r, /^Valid XML: the document is well-formed\.$/m)
  assert.match(r, /^Root element: <svg>$/m)
  assert.match(r, /^Elements: 4, attributes: 3, deepest nesting: 3 levels$/m)
  assert.match(r, /^XML declaration: version 1\.0$/m)
  assert.match(r, /xlink: http:\/\/www\.w3\.org\/1999\/xlink/)
  assert.match(out(validateXml("<a/>")), /deepest nesting: 1 level$/m)
  assert.match(out(validateXml("<ünï xml:lang='de' a.b-c='1'/>")), /Root element: <ünï>/)
})

test("xml validator: strict rules that lenient parsers skip", () => {
  const cases: [string, RegExp][] = [
    ["<a x=1/>", /attribute "x" in <a> must be in quotes/],
    ["<a checked/>", /Attribute "checked" in <a> has no value/],
    ["<a>&copy;</a>", /&copy; is not defined in XML/],
    ["<a>&#0;</a>", /&#0; refers to a character that XML does not allow/],
    ["<a><!-- x--y --></a>", /two hyphens/],
    [' <?xml version="1.0"?><a/>', /must be the very first thing/],
    ["<?xml encoding='UTF-8'?><a/>", /needs a version/],
    ["<x:a/>", /prefix "x" in <x:a> is not declared/],
  ]
  for (const [xml, re] of cases) assert.match(err(validateXml(xml)), re, xml)
  // a prefix declared on an element is not in scope for its siblings
  assert.match(err(validateXml("<r><a xmlns:x='u'><x:b/></a><x:c/></r>")), /prefix "x" in <x:c>/)
  // entities are accepted when a DOCTYPE might declare them
  const dtd = validateXml('<!DOCTYPE a [<!ENTITY copy "&#169;">]><a>&copy;</a>')
  assert.ok(dtd.ok && /DOCTYPE was not used/.test(dtd.note ?? ""))
})

test("xml validator: structural errors and limits", () => {
  assert.equal(err(validateXml("  ")), "Paste the XML you want to validate first.")
  assert.match(err(validateXml("<a><b></a>")), /^Invalid XML \(1 error\):\n- Closing tag <\/a> does not match <b>[\s\S]*Checking stops/)
  const many = `<r>${Array.from({ length: 12 }, (_, i) => `<e${i} v=${i}/>`).join("")}</r>`
  const e = err(validateXml(many))
  assert.match(e, /^Invalid XML \(more than 10 errors\):/)
  assert.equal(e.split("\n").length, 12)
})

/* ---------------- HTML formatter ---------------- */

test("html formatter: nesting, embedded CSS/JS, Unicode and errors", async () => {
  const html = out(await formatCode('<div><p>Grüße 👋</p><style>a{color:red}</style><script>let x=1</script></div>', "html", { indent: 2 }))
  assert.equal(html, "<div>\n  <p>Grüße 👋</p>\n  <style>\n    a {\n      color: red;\n    }\n  </style>\n  <script>\n    let x = 1;\n  </script>\n</div>")
  assert.match(out(await formatCode("<ul><li>a<li>b</ul>", "html", { indent: "\t" })), /^<ul>\n\t<li>a<\/li>\n\t<li>b<\/li>\n<\/ul>$/)
  assert.equal(err(await formatCode("", "html")), "Enter some HTML first.")
  const e = err(await formatCode("<p>x</p></section>", "html"))
  assert.match(e, /^Unexpected closing tag "section"\. .*\(line 1, column 9\)\.$/)
  assert.doesNotMatch(e, /https?:/)
})
