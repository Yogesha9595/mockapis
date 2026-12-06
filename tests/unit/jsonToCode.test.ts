import { test } from "node:test"
import assert from "node:assert/strict"
import { jsonToCode, jsonToSchema, pascal, type CodeLanguage } from "@/lib/tools/jsonToCode"
import { validateJsonSchema } from "@/lib/tools/jsonSchema"

const gen = (json: unknown, lang: CodeLanguage) => {
  const r = jsonToCode(typeof json === "string" ? json : JSON.stringify(json), lang)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}

const sample = {
  id: 4815162342,
  "e-mail": "a@b.c",
  class: "x",
  orders: [{ total: 1, coupon: "W" }, { total: 2.5 }],
  seen: null,
  meta: {},
  "naïve 🚀": "ü",
}

test("json to code: names from keys, initialisms and singular item types", () => {
  assert.equal(pascal("user_name"), "UserName")
  assert.equal(pascal("XMLHttpRequest"), "XmlHttpRequest")
  assert.equal(pascal("2fa"), "Field2fa")
  assert.equal(pascal("🚀"), "Field")
  assert.match(gen({ categories: [{ a: 1 }], boxes: [{ b: 1 }], data: [{ c: 1 }] }, "typescript"), /interface Category \{[\s\S]*interface Box \{[\s\S]*interface DataItem \{/)
  assert.match(gen({ userId: 1, apiUrl: "x" }, "go"), /UserID int +`json:"userId"`\n\tAPIURL string `json:"apiUrl"`/)
})

test("json to code: TypeScript", () => {
  assert.equal(
    gen(sample, "typescript"),
    'export interface Root {\n  id: number;\n  "e-mail": string;\n  class: string;\n  orders: Order[];\n  seen: unknown;\n  meta: Record<string, unknown>;\n  "naïve 🚀": string;\n}\n\nexport interface Order {\n  total: number;\n  coupon?: string;\n}',
  )
})

test("json to code: Go", () => {
  assert.equal(
    gen(sample, "go"),
    'type Root struct {\n\tID     int64          `json:"id"`\n\tEMail  string         `json:"e-mail"`\n\tClass  string         `json:"class"`\n\tOrders []Order        `json:"orders"`\n\tSeen   any            `json:"seen"`\n\tMeta   map[string]any `json:"meta"`\n\tNaïve  string         `json:"naïve 🚀"`\n}\n\ntype Order struct {\n\tTotal  float64 `json:"total"`\n\tCoupon string  `json:"coupon,omitempty"`\n}',
  )
  assert.match(gen({ a: [1, null] }, "go"), /A \[\]\*int `json:"a"`/)
})

test("json to code: Java records with Jackson names and boxed optional fields", () => {
  const java = gen(sample, "java")
  assert.match(java, /^import com\.fasterxml\.jackson\.annotation\.JsonProperty;\nimport java\.util\.List;\nimport java\.util\.Map;\n\npublic record Root\(\n    long id,\n    @JsonProperty\("e-mail"\) String eMail,\n    @JsonProperty\("class"\) String class_,/)
  assert.match(java, /public record Order\(\n        double total,\n        String coupon\n    \) \{\}/)
  assert.match(gen({ n: [{ v: 1 }, {}] }, "java"), /Integer v/)
})

test("json to code: C# classes with nullable types", () => {
  const cs = gen(sample, "csharp")
  assert.match(cs, /\[JsonPropertyName\("e-mail"\)\]\n    public string EMail \{ get; set; \} = "";/)
  assert.match(cs, /public long Id \{ get; set; \}/)
  assert.match(cs, /public string\? Coupon \{ get; set; \}/)
  assert.match(cs, /public Dictionary<string, object> Meta \{ get; set; \} = new\(\);/)
  assert.match(gen({ Root: 1 }, "csharp"), /public int RootValue/)
})

test("json to code: Python dataclasses put optional fields last", () => {
  assert.equal(
    gen({ b: 1, list: [{ x: 1, y: "s" }, { x: 2 }] }, "python"),
    'from __future__ import annotations\n\nfrom dataclasses import dataclass\nfrom typing import Optional\n\n\n@dataclass\nclass Root:\n    b: int\n    list: list[ListItem]\n\n\n@dataclass\nclass ListItem:\n    x: int\n    y: Optional[str] = None',
  )
  assert.match(gen({ class: 1, firstName: "a" }, "python"), /class_: int  # JSON key: "class"\n    first_name: str  # JSON key: "firstName"/)
})

test("json to code: arrays at the root and invalid input", () => {
  const r = jsonToCode('[{"a":1},{"a":2,"b":true}]', "typescript")
  assert.deepEqual(r, {
    ok: true,
    output: "export interface Root {\n  a: number;\n  b?: boolean;\n}",
    note: "Generated 1 type from the sample. The JSON is an array, so Root describes one item; fields missing from some items are optional.",
  })
  assert.deepEqual(jsonToCode("", "go"), { ok: false, error: "Enter some JSON first." })
  assert.match((jsonToCode("{bad", "go") as { error: string }).error, /^Invalid JSON: /)
  assert.deepEqual(jsonToCode("[1, 2]", "go"), { ok: false, error: "The array holds no objects, so there are no fields to describe. Paste an object, or an array of objects." })
  assert.deepEqual(jsonToCode('"text"', "java"), { ok: false, error: "Paste a JSON object or an array of objects; a single string, number, boolean or null has no fields to describe." })
  assert.deepEqual(jsonToCode("{}", "python"), { ok: false, error: "The object is empty, so there are no fields to describe." })
})

test("json to code: Kotlin data classes for kotlinx.serialization", () => {
  const kt = gen(sample, "kotlin")
  assert.ok(kt.startsWith("import kotlinx.serialization.SerialName\nimport kotlinx.serialization.Serializable\nimport kotlinx.serialization.json.JsonElement\n\n@Serializable\ndata class Root("))
  assert.match(kt, /    val id: Long,\n    @SerialName\("e-mail"\) val eMail: String,\n    val `class`: String,\n    val orders: List<Order>,\n    val seen: JsonElement\? = null,\n    val meta: Map<String, JsonElement>,\n    @SerialName\("naïve 🚀"\) val naïve: String\n\)/)
  assert.match(kt, /data class Order\(\n    val total: Double,\n    val coupon: String\? = null\n\)/)
  assert.ok(!gen({ a: 1 }, "kotlin").includes("SerialName"), "imports only what is used")
})

test("json to code: Swift Codable structs with CodingKeys and JSONValue", () => {
  const sw = gen(sample, "swift")
  assert.match(sw, /struct Root: Codable \{\n    let id: Int\n    let eMail: String\n    let `class`: String\n    let orders: \[Order\]\n    let seen: JSONValue\?\n    let meta: \[String: JSONValue\]\n    let naïve: String\n/)
  assert.match(sw, /enum CodingKeys: String, CodingKey \{\n        case id\n        case eMail = "e-mail"\n        case `class`\n/)
  assert.match(sw, /struct Order: Codable \{\n    let total: Double\n    let coupon: String\?\n\}/)
  assert.match(sw, /enum JSONValue: Codable/)
  const plain = gen({ a: 1, b: [true] }, "swift")
  assert.equal(plain, "import Foundation\n\nstruct Root: Codable {\n    let a: Int\n    let b: [Bool]\n}", "no CodingKeys or JSONValue when not needed")
})

test("json to code: Rust serde structs with renames and raw identifiers", () => {
  const rs = gen({ ...sample, type: "t", self: 1 }, "rust")
  assert.match(rs, /^use serde::\{Deserialize, Serialize\};\n\n#\[derive\(Debug, Clone, Serialize, Deserialize\)\]\npub struct Root \{\n    pub id: i64,\n    #\[serde\(rename = "e-mail"\)\]\n    pub e_mail: String,\n    pub class: String,/)
  assert.match(rs, /    pub seen: Option<serde_json::Value>,\n    pub meta: serde_json::Map<String, serde_json::Value>,/)
  assert.match(rs, /    pub r#type: String,\n    #\[serde\(rename = "self"\)\]\n    pub self_: i64,/)
  assert.match(rs, /    #\[serde\(skip_serializing_if = "Option::is_none"\)\]\n    pub coupon: Option<String>,/)
  assert.match(gen({ userName: null, n: [{ x: 1 }, null] }, "rust"), /#\[serde\(rename = "userName"\)\]\n    pub user_name: Option<serde_json::Value>,\n    pub n: Vec<Option<NItem>>,/)
})

test("json to code: Dart classes with fromJson and toJson", () => {
  const dt = gen(sample, "dart")
  assert.match(dt, /  final String class_;\n  final List<Order> orders;\n  final dynamic seen;\n  final Map<String, dynamic> meta;\n  final String naive;/)
  assert.match(dt, /        class_: json\['class'\] as String,\n        orders: \(json\['orders'\] as List<dynamic>\)\.map\(\(e\) => Order\.fromJson\(e as Map<String, dynamic>\)\)\.toList\(\),/)
  assert.match(dt, /        'naïve 🚀': naive,/)
  assert.match(dt, /        total: \(json\['total'\] as num\)\.toDouble\(\),\n        coupon: json\['coupon'\] as String\?,/)
  assert.match(dt, /const Order\(\{required this\.total, this\.coupon\}\);/)
  // nested lists, nullable objects, and keys that need escaping in Dart strings
  const nested = gen([{ grid: [[1.5]], team: { id: 1 }, $p: 1, "it's": 2 }, { grid: [[2]], team: null, $p: 2, "it's": 3 }], "dart")
  assert.match(nested, /grid: \(json\['grid'\] as List<dynamic>\)\.map\(\(e\) => \(e as List<dynamic>\)\.map\(\(e1\) => \(e1 as num\)\.toDouble\(\)\)\.toList\(\)\)\.toList\(\),/)
  assert.match(nested, /team: json\['team'\] == null \? null : Team\.fromJson\(json\['team'\] as Map<String, dynamic>\),/)
  assert.match(nested, /'team': team\?\.toJson\(\),\n        '\\\$p': p,\n        'it\\'s': itS,/)
  // class names are ASCII and shared shapes keep one class
  const ascii = gen({ "über": { a: 1 }, next: { "über": { a: 2 } } }, "dart")
  assert.match(ascii, /final Uber uber;[\s\S]*class Uber \{[\s\S]*class Next \{\n  final Uber uber;/)
  assert.equal(ascii.match(/^class Uber/gm)?.length, 1)
})

test("json to schema: types, required keys, nullable values and formats", () => {
  const r = jsonToSchema(JSON.stringify([
    { id: "3f2b8c1e-9d4a-4f6b-8a1e-2c7d5e9f0a13", at: "2026-03-14T10:00:00Z", day: "2026-03-14", web: "https://example.com/a?q=1", n: 1, tags: ["a"], x: null, nick: "Zo 👋" },
    { id: "a1c4e7b2-5f8d-4b3a-9c6e-1d2f3a4b5c6d", at: "2026-04-02T08:30:00.5+02:00", day: "2026-04-02", web: "ftp://h/x", n: 2.5, tags: [], x: "s" },
  ]))
  assert.ok(r.ok)
  assert.deepEqual(JSON.parse(r.output), {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "array",
    items: {
      type: "object",
      properties: {
        id: { type: "string", format: "uuid" },
        at: { type: "string", format: "date-time" },
        day: { type: "string", format: "date" },
        web: { type: "string", format: "uri" },
        n: { type: "number" },
        tags: { type: "array", items: { type: "string" } },
        x: { type: ["string", "null"] },
        nick: { type: "string" },
      },
      required: ["id", "at", "day", "web", "n", "tags", "x"],
    },
  })
  assert.equal(r.note, "Inferred a draft 2020-12 schema describing 1 object and 4 string formats.")
  // a format is dropped when some values don't match, mixed types become {}, scalars work too
  assert.deepEqual(JSON.parse((jsonToSchema('[{"e":"a@b.co","m":1},{"e":"nope","m":"1"}]') as { output: string }).output).items.properties, { e: { type: "string" }, m: {} })
  assert.deepEqual(jsonToSchema('"hi"'), { ok: true, output: '{\n  "$schema": "https://json-schema.org/draft/2020-12/schema",\n  "type": "string"\n}', note: "Inferred a draft 2020-12 schema describing 0 objects." })
  assert.deepEqual(JSON.parse((jsonToSchema('{"a":[],"b":{}}') as { output: string }).output).properties, { a: { type: "array" }, b: { type: "object" } })
  assert.equal(jsonToSchema("{").ok, false)
})

test("json to schema: the generated schema accepts its own sample", async () => {
  const data = JSON.stringify({ id: 1, user: { email: "zoë@example.com", tags: ["x"] }, items: [{ p: 1 }, { p: 2.5, opt: true }], gone: null })
  const schema = jsonToSchema(data)
  assert.ok(schema.ok)
  const r = await validateJsonSchema(schema.output, data)
  assert.ok(r.ok && r.output.startsWith("Valid"), r.ok ? r.output : r.error)
  assert.ok(!schema.output.includes("format"), "a non-ASCII address is idn-email, not email")
  // every format the generator detects is one the validator accepts; look-alikes get no format
  const strings = ["a.b+c@ex-ample.co.uk", "2024-02-29", "2023-02-29", "2026-12-06T23:59:59.123Z", "2026-12-06T24:00:00Z", "2026-12-06 10:00:00Z",
    "https://ex.com/p?q=1#h", "https://ex.com/ü", "urn:isbn:123", "3F2B8C1E-9D4A-4F6B-8A1E-2C7D5E9F0A13", "user@localhost", "Grüße 👋"]
  for (const v of strings) {
    const one = jsonToSchema(JSON.stringify({ v }))
    assert.ok(one.ok)
    const check = await validateJsonSchema(one.output, JSON.stringify({ v }))
    assert.ok(check.ok && check.output.startsWith("Valid"), `${v}: ${check.ok ? check.output : check.error}`)
  }
  const formats = strings.map((v) => (JSON.parse((jsonToSchema(JSON.stringify(v)) as { output: string }).output).format ?? "-"))
  assert.deepEqual(formats, ["email", "date", "-", "date-time", "-", "-", "uri", "-", "-", "uuid", "-", "-"])
})
