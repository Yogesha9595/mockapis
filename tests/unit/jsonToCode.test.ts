import { test } from "node:test"
import assert from "node:assert/strict"
import { jsonToCode, pascal, type CodeLanguage } from "@/lib/tools/jsonToCode"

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
