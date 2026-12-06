import { test } from "node:test"
import assert from "node:assert/strict"
import { csvToHtml, csvToXml, csvToYaml, xmlToCsv, xmlToYaml, yamlToCsv, yamlToXml } from "@/lib/tools/dataConvert"

test("xml to csv: repeated elements become rows, attributes and nested elements columns", () => {
  const r = xmlToCsv('<feed><e id="1"><t>Grüße 👋</t><a><n>Zoë</n></a></e><e id="2"><t>x, y</t><p c="EUR">5</p></e></feed>')
  assert.deepEqual(r, {
    ok: true,
    output: 'id,t,a.n,p.c,p\n1,Grüße 👋,Zoë,,\n2,"x, y",,EUR,5',
    note: "Each <e> element inside <feed> became a row: 2 rows, 5 columns.",
  })
  // a single record under the root, and a list of text elements
  assert.equal((xmlToCsv("<a><b><c>1</c><d>2</d></b></a>") as { output: string }).output, "c,d\n1,2")
  assert.equal((xmlToCsv("<tags><tag>a</tag><tag>b</tag></tags>", "\t") as { output: string }).output, "tag\na\nb")
  // an attribute that clashes with a child element keeps its @
  assert.match((xmlToCsv('<r><i n="attr"><n>child</n></i><i n="2"><n>3</n></i></r>') as { output: string }).output, /^@n,n\nattr,child\n2,3$/)
})

test("xml to csv / yaml: invalid input", async () => {
  assert.deepEqual(xmlToCsv("  "), { ok: false, error: "Paste the XML you want as CSV first." })
  assert.deepEqual(xmlToCsv("<a><b></a>"), { ok: false, error: "Closing tag </a> does not match <b> opened on line 1 (line 1)." })
  assert.deepEqual(await xmlToYaml(""), { ok: false, error: "Paste the XML you want as YAML first." })
  assert.equal((await xmlToYaml("<a>")).ok, false)
})

test("xml to yaml: attributes, lists and Unicode", async () => {
  assert.deepEqual(await xmlToYaml('<s env="prod"><f>a</f><f>b 🚀</f><port>443</port></s>'), {
    ok: true,
    output: 's:\n  "@env": prod\n  f:\n    - a\n    - b 🚀\n  port: "443"',
  })
  assert.match((await xmlToYaml("<a><b>1</b></a>", 4) as { output: string }).output, /^a:\n {4}b: "1"$/)
})

test("yaml to xml: attributes, lists, documents and escaping", async () => {
  assert.deepEqual(await yamlToXml('book:\n  "@id": b1\n  title: Fish & chips 🐟\n  tags: [a, b]'), {
    ok: true,
    output: '<?xml version="1.0" encoding="UTF-8"?>\n<book id="b1">\n  <title>Fish &amp; chips 🐟</title>\n  <tags>a</tags>\n  <tags>b</tags>\n</book>',
  })
  const docs = await yamlToXml("a: 1\n---\nb: .inf")
  assert.ok(docs.ok)
  assert.equal(docs.note, "2 YAML documents, each written as an <item> element. .inf and .nan values became empty elements.")
  assert.match((await yamlToXml("first name: Ada") as { note: string }).note, /first name → first_name/)
  assert.deepEqual(await yamlToXml(" \n"), { ok: false, error: "Paste the YAML you want as XML first." })
  assert.deepEqual(await yamlToXml("a: 1\na: 2"), { ok: false, error: "YAML error: Map keys must be unique at line 2, column 1" })
})

test("yaml to csv: lists, wrapper keys, nesting and errors", async () => {
  assert.deepEqual(await yamlToCsv("people:\n  - name: José 🚀\n    addr:\n      city: Zürich\n  - name: Ada\n    tags: [x, y]"), {
    ok: true,
    output: 'name,addr.city,tags\nJosé 🚀,Zürich,\nAda,,"[""x"",""y""]"',
    note: "Rows taken from the people list: 2 rows, 3 columns.",
  })
  assert.equal((await yamlToCsv("- a: 1\n  b: 2", ";") as { output: string }).output, "a;b\n1;2")
  assert.equal((await yamlToCsv("a: 1\nb: x") as { output: string }).output, "a,b\n1,x")
  assert.deepEqual(await yamlToCsv("42"), { ok: false, error: "A CSV needs a list of mappings, such as - name: Ada, but the YAML is a single value." })
  assert.deepEqual(await yamlToCsv("[]"), { ok: false, error: "The list is empty, so there are no rows to write." })
  assert.deepEqual(await yamlToCsv(""), { ok: false, error: "Paste the YAML you want as CSV first." })
  assert.match((await yamlToCsv("a: [1") as { error: string }).error, /^YAML error: /)
})

test("csv to xml: rows, renamed headers, escaping and text values", () => {
  assert.deepEqual(csvToXml('id,first name,note\n007,Zoë,"a < b & c 🚀"'), {
    ok: true,
    output: '<?xml version="1.0" encoding="UTF-8"?>\n<rows>\n  <row>\n    <id>007</id>\n    <first_name>Zoë</first_name>\n    <note>a &lt; b &amp; c 🚀</note>\n  </row>\n</rows>',
    note: "1 row, 3 columns, comma-separated. Renamed a key that can't be XML names: first name → first_name.",
  })
  assert.deepEqual(csvToXml(""), { ok: false, error: "Paste CSV with a header row to convert to XML first." })
  assert.deepEqual(csvToXml("a,b\n1,2,3"), { ok: false, error: "Row 2 has 3 fields but the header has 2. Check for an unquoted comma inside a value." })
})

test("csv to yaml: typed and text values, YAML 1.1 safe quoting", async () => {
  assert.deepEqual(await csvToYaml("name,count,on,zip\nGrüße 👋,3,yes,007"), {
    ok: true,
    output: '- name: Grüße 👋\n  count: 3\n  "on": "yes"\n  zip: "007"',
    note: "1 row, 4 columns, comma-separated.",
  })
  assert.equal((await csvToYaml("qty\n3", false) as { output: string }).output, '- qty: "3"')
  assert.deepEqual(await csvToYaml("\n"), { ok: false, error: "Paste CSV with a header row to convert to YAML first." })
  assert.deepEqual(await csvToYaml('a\n"x'), { ok: false, error: 'A quoted field that starts on line 2 is never closed with ".' })
})

test("csv to html: header, escaping, padding, line breaks and no-header mode", () => {
  assert.deepEqual(csvToHtml('h1,h2\n"<b>&\n""x""",🚀\nonly'), {
    ok: true,
    output:
      "<table>\n  <thead>\n    <tr>\n      <th>h1</th>\n      <th>h2</th>\n    </tr>\n  </thead>\n  <tbody>\n" +
      "    <tr>\n      <td>&lt;b&gt;&amp;<br>&quot;x&quot;</td>\n      <td>🚀</td>\n    </tr>\n" +
      "    <tr>\n      <td>only</td>\n      <td></td>\n    </tr>\n  </tbody>\n</table>",
    note: "2 rows, 2 columns. The first row became the header. 1 short row was padded with empty cells.",
  })
  const plain = csvToHtml("a;b\nc;d", false)
  assert.ok(plain.ok && !plain.output.includes("<thead>") && plain.output.includes("<td>c</td>"))
  assert.equal(plain.ok && plain.note, "2 rows, 2 columns.")
  assert.deepEqual(csvToHtml("\n\n"), { ok: false, error: "Paste the CSV you want as an HTML table first." })
})
