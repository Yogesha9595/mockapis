import { test } from "node:test"
import assert from "node:assert/strict"
import { csvToJson, jsonToCsv, detectDelimiter, parseCsv } from "@/lib/tools/csv"
import { formatXml, xmlToJson, jsonToXml } from "@/lib/tools/xml"
import { htmlEscape, htmlUnescape } from "@/lib/tools/htmlEscape"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: { ok: boolean; output?: string; error?: string }) => {
  assert.ok(r.ok, `expected success, got: ${r.error}`)
  return r.output as string
}

const err = (r: ToolResult) => (r.ok ? "" : r.error)
const note = (r: ToolResult) => (r.ok ? (r.note ?? "") : "")

/* ---------------- CSV ---------------- */

test("csv: delimiter detection respects quotes", () => {
  assert.equal(detectDelimiter("a;b;c\n1;2;3"), ";")
  assert.equal(detectDelimiter("a\tb\n1\t2"), "\t")
  assert.equal(detectDelimiter("a|b\n1|2"), "|")
  assert.equal(detectDelimiter('"x;y;z",b\n1,2'), ",")
})

test("csv: quoted fields, doubled quotes, line breaks, CRLF and BOM", () => {
  const r = parseCsv('﻿name,note\r\n"Ada","said ""hi""\nthen left"\r\nGrace,ok', ",")
  assert.ok(r.ok)
  if (r.ok) assert.deepEqual(r.rows, [["name", "note"], ["Ada", 'said "hi"\nthen left'], ["Grace", "ok"]])
})

test("csv to json: types, leading zeros, unsafe integers, Unicode and emoji", () => {
  const json = JSON.parse(out(csvToJson("id,zip,big,ok,name\n1,007,12345678901234567890,true,Zoë 👋")))
  assert.deepEqual(json, [{ id: 1, zip: "007", big: "12345678901234567890", ok: true, name: "Zoë 👋" }])
  const text = JSON.parse(out(csvToJson("id,ok\n1,true", { inferTypes: false })))
  assert.deepEqual(text, [{ id: "1", ok: "true" }])
})

test("csv to json: duplicate and blank headers, short rows", () => {
  const json = JSON.parse(out(csvToJson("name,name,\nA,B,C\nX")))
  assert.deepEqual(json, [{ name: "A", name_2: "B", column3: "C" }, { name: "X", name_2: "", column3: "" }])
})

test("csv to json: invalid input fails with a clear message", () => {
  assert.equal(err(csvToJson("  ")), "Enter CSV with a header row first.")
  assert.match(err(csvToJson("a,b\n1,2,3")), /Row 2 has 3 fields/)
  assert.match(err(csvToJson('a\n"open')), /never closed/)
})

test("json to csv: flattening, quoting, delimiters and round trip", () => {
  const csv = out(jsonToCsv('[{"a":{"b":1},"t":["x"],"s":" pad"},{"c":"Zoë, 👋"}]'))
  assert.equal(csv, 'a.b,t,s,c\n1,"[""x""]"," pad",\n,,,"Zoë, 👋"')
  assert.equal(out(jsonToCsv('{"a":"1;2","b":2}', ";")), 'a;b\n"1;2";2')
  assert.equal(out(jsonToCsv('[{"a":1,"b":2}]', "\t")), "a\tb\n1\t2")
  const back = JSON.parse(out(csvToJson(out(jsonToCsv('[{"name":"O\'Brien, \\"Jr\\"","n":5}]')))))
  assert.deepEqual(back, [{ name: 'O\'Brien, "Jr"', n: 5 }])
})

test("json to csv: invalid input fails", () => {
  assert.ok(!jsonToCsv("{oops").ok)
  assert.ok(!jsonToCsv("[]").ok)
  assert.ok(!jsonToCsv('"text"').ok)
  assert.match(err(jsonToCsv('[{"a":1}, 2]')), /Item 2/)
})

/* ---------------- XML ---------------- */

test("xml formatter: indents, keeps text, CDATA, comments and self-closing tags", () => {
  const x = '<?xml version="1.0"?><a><!-- c --><b x=\'1\'>Zoë 👋</b><c/><d></d><e><![CDATA[<raw>]]></e></a>'
  assert.equal(
    out(formatXml(x)),
    "<?xml version=\"1.0\"?>\n<a>\n  <!-- c -->\n  <b x='1'>Zoë 👋</b>\n  <c/>\n  <d></d>\n  <e><![CDATA[<raw>]]></e>\n</a>"
  )
  assert.equal(out(formatXml("<a><b/></a>", "\t")), "<a>\n\t<b/>\n</a>")
  assert.equal(out(formatXml('<a xml:space="preserve"> <b>x</b> </a>')), '<a xml:space="preserve"> <b>x</b> </a>')
})

test("xml formatter: invalid input fails", () => {
  assert.equal(err(formatXml("")), "Enter some XML first.")
  assert.match(err(formatXml("<a><b></a>")), /does not match/)
  assert.match(err(formatXml("<a>&</a>")), /&amp;/)
})

test("xml to json: attributes, arrays, #text, entities, CDATA and Unicode", () => {
  const j = JSON.parse(out(xmlToJson('<r a="1&amp;2"><i>x</i><i>y</i><i>z</i><p k="v">शब्द 👋</p><c><![CDATA[<b>]]></c><e/></r>')))
  assert.deepEqual(j, { r: { "@a": "1&2", i: ["x", "y", "z"], p: { "@k": "v", "#text": "शब्द 👋" }, c: "<b>", e: "" } })
  assert.ok(!xmlToJson("<a>").ok)
})

test("json to xml: attributes, text, arrays, null, escaping and renamed keys", () => {
  const r = jsonToXml('{"a":{"@id":"1\\"","#text":"x < y & z","b":[1,2],"n":null,"first name":"Zoë 👋","2fa":true}}')
  assert.equal(
    out(r),
    '<?xml version="1.0" encoding="UTF-8"?>\n<a id="1&quot;">\n  x &lt; y &amp; z\n  <b>1</b>\n  <b>2</b>\n  <n/>\n  <first_name>Zoë 👋</first_name>\n  <_2fa>true</_2fa>\n</a>'
  )
  assert.match(note(r), /Renamed 2 keys/)
  assert.ok(!jsonToXml("{bad").ok)
  assert.ok(!jsonToXml("").ok)
})

test("xml and json round trip", () => {
  const xml = '<order id="7"><item>Tea</item><item>Mug</item></order>'
  const back = out(jsonToXml(out(xmlToJson(xml))))
  assert.equal(back, '<?xml version="1.0" encoding="UTF-8"?>\n<order id="7">\n  <item>Tea</item>\n  <item>Mug</item>\n</order>')
})

/* ---------------- HTML escape ---------------- */

test("html escape: the five characters only, Unicode untouched", () => {
  assert.equal(out(htmlEscape(`<a title="x">Tom's & Zoë 👋</a>`)), "&lt;a title=&quot;x&quot;&gt;Tom&#39;s &amp; Zoë 👋&lt;/a&gt;")
  assert.equal(note(htmlEscape("plain")), "Nothing to escape: the text has no & < > \" or ' characters.")
  assert.ok(!htmlEscape("").ok)
})

test("html unescape: named, decimal and hex references; unknown and invalid left as written", () => {
  const r = htmlUnescape("&lt;b&gt; &eacute;&#233;&#xE9; &#x1F44B; &foo; &#xD800; &copy")
  assert.equal(out(r), "<b> ééé 👋 &foo; &#xD800; &copy")
  assert.match(note(r), /Decoded 6 entities\. Left as written \(not recognised\): &foo;\./)
  assert.ok(!htmlUnescape("").ok)
})

test("html escape round trip", () => {
  const s = `<p class="x">'quotes' & "more" — ✓ 👋</p>`
  assert.equal(out(htmlUnescape(out(htmlEscape(s)))), s)
})
