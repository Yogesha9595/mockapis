import { parseJson } from "./json"
import { fail, ok, type ToolResult } from "./types"

/**
 * JSON → type definitions. One sample is turned into a type model (fields
 * missing from some array items become optional, null makes a field
 * nullable, int and float merge to float), and each language writes
 * idiomatic declarations from that model.
 */

type Prim = "string" | "int" | "float" | "bool"
export type Shape =
  | { k: "null" }
  | { k: "any"; nullable: boolean }
  | { k: "prim"; p: Prim; big: boolean; nullable: boolean; format?: StringFormat }
  | { k: "array"; item: Shape; nullable: boolean }
  | { k: "object"; fields: Field[]; nullable: boolean; name?: string }
type Field = { key: string; shape: Shape; optional: boolean }

const INT32 = 2 ** 31 - 1

/* String formats recorded for JSON Schema output (the code generators ignore them) */
type StringFormat = "date-time" | "date" | "email" | "uri" | "uuid"
// Deliberately strict (ASCII only, real calendar dates), so a detected format never rejects its own sample
const realDate = (d: string) => {
  const t = Date.parse(`${d}T00:00:00Z`)
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d
}
const FORMATS: [StringFormat, (v: string) => boolean][] = [
  ["date-time", (v) => /^\d{4}-\d{2}-\d{2}[Tt]([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?([Zz]|[+-]([01]\d|2[0-3]):[0-5]\d)$/.test(v) && realDate(v.slice(0, 10))],
  ["date", (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && realDate(v)],
  ["email", (v) => /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(v)],
  ["uuid", (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)],
  ["uri", (v) => /^[a-z][a-z0-9+.-]*:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+$/i.test(v)],
]
const formatOf = (v: string): StringFormat | undefined => FORMATS.find(([, ok]) => ok(v))?.[0]

/* ---------------- INFERENCE ---------------- */

function infer(v: unknown): Shape {
  if (v === null) return { k: "null" }
  if (typeof v === "string") return { k: "prim", p: "string", big: false, nullable: false, format: formatOf(v) }
  if (typeof v === "boolean") return { k: "prim", p: "bool", big: false, nullable: false }
  if (typeof v === "number") {
    return Number.isInteger(v) ? { k: "prim", p: "int", big: Math.abs(v) > INT32, nullable: false } : { k: "prim", p: "float", big: false, nullable: false }
  }
  if (Array.isArray(v)) {
    const item = v.length ? v.map(infer).reduce(merge) : ({ k: "any", nullable: false } as Shape)
    return { k: "array", item, nullable: false }
  }
  const o = v as Record<string, unknown>
  return { k: "object", nullable: false, fields: Object.keys(o).map((key) => ({ key, shape: infer(o[key]), optional: false })) }
}

const nullable = (s: Shape): Shape => (s.k === "null" ? s : { ...s, nullable: true })

function merge(a: Shape, b: Shape): Shape {
  if (a.k === "null") return nullable(b)
  if (b.k === "null") return nullable(a)
  const n = a.nullable || b.nullable
  if (a.k === "prim" && b.k === "prim") {
    if (a.p === b.p) return { ...a, big: a.big || b.big, nullable: n, format: a.format === b.format ? a.format : undefined }
    if ((a.p === "int" && b.p === "float") || (a.p === "float" && b.p === "int")) return { k: "prim", p: "float", big: false, nullable: n }
    return { k: "any", nullable: n }
  }
  if (a.k === "array" && b.k === "array") {
    const empty = (s: Shape) => s.k === "any" && !s.nullable
    const item = empty(a.item) ? b.item : empty(b.item) ? a.item : merge(a.item, b.item)
    return { k: "array", item, nullable: n }
  }
  if (a.k === "object" && b.k === "object") {
    const fields: Field[] = a.fields.map((f) => {
      const other = b.fields.find((g) => g.key === f.key)
      return other ? { key: f.key, shape: merge(f.shape, other.shape), optional: f.optional || other.optional } : { ...f, optional: true }
    })
    for (const g of b.fields) if (!a.fields.some((f) => f.key === g.key)) fields.push({ ...g, optional: true })
    return { k: "object", fields, nullable: n }
  }
  return { k: "any", nullable: n }
}

/* ---------------- NAMES ---------------- */

function words(key: string): string[] {
  return key
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()

export function pascal(key: string, fallback = "Field"): string {
  const s = words(key).map(cap).join("")
  if (!s) return fallback
  return /^\p{N}/u.test(s) ? `${fallback}${s}` : s
}
function camel(key: string, fallback = "field"): string {
  const p = pascal(key, cap(fallback))
  return p.charAt(0).toLowerCase() + p.slice(1)
}
function snake(key: string, fallback = "field"): string {
  const s = words(key).map((w) => w.toLowerCase()).join("_")
  if (!s) return fallback
  return /^\p{N}/u.test(s) ? `${fallback}_${s}` : s
}

function singular(name: string): string {
  if (/ies$/i.test(name)) return name.slice(0, -3) + "y"
  if (/(ss|us|is)$/i.test(name)) return name
  if (/(ch|sh|x|ses)es$/i.test(name)) return name.slice(0, -2)
  if (/s$/i.test(name) && name.length > 1) return name.slice(0, -1)
  return `${name}Item`
}

const signature = (s: Shape): string =>
  s.k === "object" ? `{${s.fields.map((f) => `${f.key}${f.optional ? "?" : ""}:${signature(f.shape)}`).join(",")}}` : s.k === "array" ? `[${signature(s.item)}]` : s.k === "prim" ? s.p : s.k

/** Gives every object shape a type name; identical shapes with the same name share one type. */
function nameTypes(root: Shape, rootName: string): { objects: (Shape & { k: "object" })[] } {
  const objects: (Shape & { k: "object" })[] = []
  const used = new Map<string, string>() // name → signature
  const visit = (s: Shape, hint: string) => {
    if (s.k === "array") return visit(s.item, singular(hint))
    if (s.k !== "object") return
    if (s.fields.length === 0) return // written as a map / dictionary
    const sig = signature(s)
    let name = hint
    for (let i = 2; used.has(name) && used.get(name) !== sig; i++) name = `${hint}${i}`
    s.name = name
    if (!used.has(name)) {
      used.set(name, sig)
      objects.push(s)
    }
    for (const f of s.fields) visit(f.shape, pascal(f.key))
  }
  visit(root, rootName)
  return { objects }
}

/* ---------------- LANGUAGES ---------------- */

export type CodeLanguage = "typescript" | "go" | "java" | "csharp" | "python" | "kotlin" | "swift" | "rust" | "dart"

const GO_INITIALISMS = new Set(["Id", "Url", "Uri", "Api", "Http", "Https", "Json", "Xml", "Html", "Uuid", "Ip", "Sql", "Cpu", "Ui", "Os", "Db", "Ttl", "Sku"])
const JAVA_KEYWORDS = new Set("abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null record var yield".split(" "))
const PY_KEYWORDS = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "))

function typescript(objects: (Shape & { k: "object" })[]): string {
  const t = (s: Shape): string => {
    const base = (() => {
      switch (s.k) {
        case "null": case "any": return "unknown"
        case "prim": return s.p === "string" ? "string" : s.p === "bool" ? "boolean" : "number"
        case "array": { const i = t(s.item); return /[ |]/.test(i) ? `(${i})[]` : `${i}[]` }
        case "object": return s.name ?? "Record<string, unknown>"
      }
    })()
    return s.k !== "null" && s.nullable && base !== "unknown" ? `${base} | null` : base
  }
  return objects
    .map((o) => {
      const lines = o.fields.map((f) => {
        const key = /^[A-Za-z_$][\w$]*$/.test(f.key) ? f.key : JSON.stringify(f.key)
        return `  ${key}${f.optional ? "?" : ""}: ${t(f.shape)};`
      })
      return `export interface ${o.name} {\n${lines.join("\n")}\n}`
    })
    .join("\n\n")
}

function align(rows: string[][], indent: string): string[] {
  const widths = rows[0]?.map((_, i) => Math.max(...rows.map((r) => (i < r.length - 1 ? r[i].length : 0)))) ?? []
  return rows.map((r) => indent + r.map((c, i) => (i < r.length - 1 ? c.padEnd(widths[i]) : c)).join(" "))
}

function go(objects: (Shape & { k: "object" })[]): string {
  const name = (key: string) => words(key).map((w) => (GO_INITIALISMS.has(cap(w)) ? w.toUpperCase() : cap(w))).join("") || "Field"
  const t = (s: Shape): string => {
    switch (s.k) {
      case "null": case "any": return "any"
      case "prim": {
        const b = s.p === "string" ? "string" : s.p === "bool" ? "bool" : s.p === "float" ? "float64" : s.big ? "int64" : "int"
        return s.nullable ? `*${b}` : b
      }
      case "array": return `[]${t(s.item)}`
      case "object": return s.name ? (s.nullable ? `*${s.name}` : s.name) : "map[string]any"
    }
  }
  return objects
    .map((o) => {
      const seen = new Map<string, number>()
      const rows = o.fields.map((f) => {
        let n = name(f.key)
        if (/^\p{N}/u.test(n)) n = `Field${n}`
        const c = (seen.get(n) ?? 0) + 1
        seen.set(n, c)
        if (c > 1) n += c
        return [n, t(f.shape), `\`json:"${f.key.replace(/["\\`]/g, "")}${f.optional ? ",omitempty" : ""}"\``]
      })
      return `type ${o.name} struct {\n${align(rows, "\t").join("\n")}\n}`
    })
    .join("\n\n")
}

function java(objects: (Shape & { k: "object" })[]): string {
  let usesList = false, usesMap = false, usesProp = false
  const t = (s: Shape, boxed: boolean): string => {
    switch (s.k) {
      case "null": case "any": return "Object"
      case "prim": {
        const box = boxed || s.nullable
        if (s.p === "string") return "String"
        if (s.p === "bool") return box ? "Boolean" : "boolean"
        if (s.p === "float") return box ? "Double" : "double"
        return s.big ? (box ? "Long" : "long") : box ? "Integer" : "int"
      }
      case "array": usesList = true; return `List<${t(s.item, true)}>`
      case "object": if (!s.name) { usesMap = true; return "Map<String, Object>" } return s.name
    }
  }
  const record = (o: Shape & { k: "object" }, indent: string, nested: string[]) => {
    const seen = new Set<string>()
    const comps = o.fields.map((f) => {
      let n = camel(f.key)
      if (JAVA_KEYWORDS.has(n)) n += "_"
      while (seen.has(n)) n += "_"
      seen.add(n)
      const ann = n !== f.key ? `@JsonProperty(${JSON.stringify(f.key)}) ` : ""
      if (ann) usesProp = true
      return `${indent}    ${ann}${t(f.shape, f.optional)} ${n}`
    })
    const body = nested.length ? ` {\n${nested.join("\n\n")}\n${indent}}` : " {}"
    return `${indent}public record ${o.name}(\n${comps.join(",\n")}\n${indent})${body}`
  }
  const [root, ...rest] = objects
  const nested = rest.map((o) => record(o, "    ", []))
  const code = record(root, "", nested)
  const imports = [usesProp && "import com.fasterxml.jackson.annotation.JsonProperty;", usesList && "import java.util.List;", usesMap && "import java.util.Map;"].filter(Boolean)
  return (imports.length ? imports.join("\n") + "\n\n" : "") + code
}

function csharp(objects: (Shape & { k: "object" })[]): string {
  let usesCollections = false
  const t = (s: Shape, optional: boolean): { type: string; init: string } => {
    const nul = optional || s.k === "null" || ("nullable" in s && s.nullable)
    switch (s.k) {
      case "null": case "any": return { type: "object?", init: "" }
      case "prim": {
        if (s.p === "string") return nul ? { type: "string?", init: "" } : { type: "string", init: ' = "";' }
        const b = s.p === "bool" ? "bool" : s.p === "float" ? "double" : s.big ? "long" : "int"
        return { type: nul ? `${b}?` : b, init: "" }
      }
      case "array": {
        usesCollections = true
        const i = t(s.item, false).type
        return nul ? { type: `List<${i}>?`, init: "" } : { type: `List<${i}>`, init: " = new();" }
      }
      case "object": {
        if (!s.name) { usesCollections = true; return nul ? { type: "Dictionary<string, object>?", init: "" } : { type: "Dictionary<string, object>", init: " = new();" } }
        return nul ? { type: `${s.name}?`, init: "" } : { type: s.name, init: " = new();" }
      }
    }
  }
  const classes = objects.map((o) => {
    const seen = new Set<string>()
    const props = o.fields.map((f) => {
      let n = pascal(f.key)
      if (n === o.name) n += "Value"
      while (seen.has(n)) n += "_"
      seen.add(n)
      const { type, init } = t(f.shape, f.optional)
      return `    [JsonPropertyName(${JSON.stringify(f.key)})]\n    public ${type} ${n} { get; set; }${init}`
    })
    return `public class ${o.name}\n{\n${props.join("\n\n")}\n}`
  })
  const usings = [usesCollections && "using System.Collections.Generic;", "using System.Text.Json.Serialization;"].filter(Boolean)
  return `${usings.join("\n")}\n\n${classes.join("\n\n")}`
}

function python(objects: (Shape & { k: "object" })[]): string {
  let usesAny = false, usesOptional = false
  const t = (s: Shape): string => {
    const base = (() => {
      switch (s.k) {
        case "null": case "any": usesAny = true; return "Any"
        case "prim": return s.p === "string" ? "str" : s.p === "bool" ? "bool" : s.p === "float" ? "float" : "int"
        case "array": return `list[${t(s.item)}]`
        case "object": if (!s.name) { usesAny = true; return "dict[str, Any]" } return s.name
      }
    })()
    if (s.k !== "null" && s.k !== "any" && s.nullable) { usesOptional = true; return `Optional[${base}]` }
    return base
  }
  const classes = objects.map((o) => {
    const seen = new Set<string>()
    const lines = o.fields.map((f) => {
      let n = snake(f.key)
      if (PY_KEYWORDS.has(n)) n += "_"
      while (seen.has(n)) n += "_"
      seen.add(n)
      let type = t(f.shape)
      if (f.optional && !type.startsWith("Optional[") && type !== "Any") { usesOptional = true; type = `Optional[${type}]` }
      const note = n !== f.key ? `  # JSON key: ${JSON.stringify(f.key)}` : ""
      return { optional: f.optional, line: `    ${n}: ${type}${f.optional ? " = None" : ""}${note}` }
    })
    // dataclass fields with defaults must come after the ones without
    const ordered = [...lines.filter((l) => !l.optional), ...lines.filter((l) => l.optional)].map((l) => l.line)
    return `@dataclass\nclass ${o.name}:\n${ordered.join("\n")}`
  })
  const typing = [usesAny && "Any", usesOptional && "Optional"].filter(Boolean).join(", ")
  const header = ["from __future__ import annotations", "", "from dataclasses import dataclass", ...(typing ? [`from typing import ${typing}`] : [])]
  return `${header.join("\n")}\n\n\n${classes.join("\n\n\n")}`
}

const KOTLIN_KEYWORDS = new Set("as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while".split(" "))
const SWIFT_KEYWORDS = new Set("associatedtype class deinit enum extension fileprivate func import init inout internal let open operator private protocol public rethrows static struct subscript typealias var break case continue default defer do else fallthrough for guard if in repeat return switch where while as Any catch false is nil super self Self throw throws true try".split(" "))
const RUST_KEYWORDS = new Set("as break const continue else enum extern false fn for if impl in let loop match mod move mut pub ref return static struct trait true type unsafe use where while async await dyn abstract become box do final macro override priv typeof unsized virtual yield try gen".split(" "))
const RUST_NO_RAW = new Set(["crate", "self", "Self", "super"])
const DART_KEYWORDS = new Set("assert break case catch class const continue default do else enum extends false final finally for if in is new null rethrow return super switch this throw true try var void while with".split(" "))

/** Field names for one type: converted, keyword-safe and unique */
function fieldNames(o: Shape & { k: "object" }, convert: (key: string) => string, safe: (name: string) => string): string[] {
  const seen = new Set<string>()
  return o.fields.map((f) => {
    let n = safe(convert(f.key))
    while (seen.has(n)) n += "_"
    seen.add(n)
    return n
  })
}

function kotlin(objects: (Shape & { k: "object" })[]): string {
  let usesElement = false, usesSerialName = false
  const t = (s: Shape): string => {
    const base = (() => {
      switch (s.k) {
        case "null": case "any": usesElement = true; return "JsonElement"
        case "prim": return s.p === "string" ? "String" : s.p === "bool" ? "Boolean" : s.p === "float" ? "Double" : s.big ? "Long" : "Int"
        case "array": return `List<${t(s.item)}>`
        case "object": if (!s.name) { usesElement = true; return "Map<String, JsonElement>" } return s.name
      }
    })()
    return s.k === "null" || ("nullable" in s && s.nullable) ? `${base}?` : base
  }
  const classes = objects.map((o) => {
    const names = fieldNames(o, (k) => camel(k), (n) => (KOTLIN_KEYWORDS.has(n) ? `\`${n}\`` : n))
    const params = o.fields.map((f, i) => {
      const plain = names[i].replace(/`/g, "")
      const ann = plain !== f.key ? `@SerialName(${JSON.stringify(f.key)}) ` : ""
      if (ann) usesSerialName = true
      let type = t(f.shape)
      if (f.optional && !type.endsWith("?")) type += "?"
      return `    ${ann}val ${names[i]}: ${type}${type.endsWith("?") ? " = null" : ""}`
    })
    return `@Serializable\ndata class ${o.name}(\n${params.join(",\n")}\n)`
  })
  const imports = [usesSerialName && "import kotlinx.serialization.SerialName", "import kotlinx.serialization.Serializable", usesElement && "import kotlinx.serialization.json.JsonElement"].filter(Boolean)
  return `${imports.join("\n")}\n\n${classes.join("\n\n")}`
}

const SWIFT_JSON_VALUE = `/// Any JSON value, for fields whose type the sample doesn't show.
enum JSONValue: Codable {
    case string(String), number(Double), bool(Bool), object([String: JSONValue]), array([JSONValue]), null

    init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let v = try? c.decode(Bool.self) { self = .bool(v) }
        else if let v = try? c.decode(Double.self) { self = .number(v) }
        else if let v = try? c.decode(String.self) { self = .string(v) }
        else if let v = try? c.decode([JSONValue].self) { self = .array(v) }
        else { self = .object(try c.decode([String: JSONValue].self)) }
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .string(let v): try c.encode(v)
        case .number(let v): try c.encode(v)
        case .bool(let v): try c.encode(v)
        case .object(let v): try c.encode(v)
        case .array(let v): try c.encode(v)
        case .null: try c.encodeNil()
        }
    }
}`

function swift(objects: (Shape & { k: "object" })[]): string {
  let usesValue = false
  const t = (s: Shape): string => {
    const base = (() => {
      switch (s.k) {
        case "null": case "any": usesValue = true; return "JSONValue"
        case "prim": return s.p === "string" ? "String" : s.p === "bool" ? "Bool" : s.p === "float" ? "Double" : "Int"
        case "array": return `[${t(s.item)}]`
        case "object": if (!s.name) { usesValue = true; return "[String: JSONValue]" } return s.name
      }
    })()
    return s.k === "null" || ("nullable" in s && s.nullable) ? `${base}?` : base
  }
  const structs = objects.map((o) => {
    const names = fieldNames(o, (k) => camel(k), (n) => (SWIFT_KEYWORDS.has(n) ? `\`${n}\`` : n))
    const props = o.fields.map((f, i) => {
      let type = t(f.shape)
      if (f.optional && !type.endsWith("?")) type += "?"
      return `    let ${names[i]}: ${type}`
    })
    const renamed = o.fields.some((f, i) => names[i].replace(/`/g, "") !== f.key)
    const keys = renamed
      ? `\n\n    enum CodingKeys: String, CodingKey {\n${o.fields.map((f, i) => `        case ${names[i]}${names[i].replace(/`/g, "") !== f.key ? ` = ${JSON.stringify(f.key)}` : ""}`).join("\n")}\n    }`
      : ""
    return `struct ${o.name}: Codable {\n${props.join("\n")}${keys}\n}`
  })
  return `import Foundation\n\n${structs.join("\n\n")}${usesValue ? `\n\n${SWIFT_JSON_VALUE}` : ""}`
}

function rust(objects: (Shape & { k: "object" })[]): string {
  const t = (s: Shape): string => {
    switch (s.k) {
      case "null": return "Option<serde_json::Value>"
      case "any": return "serde_json::Value"
      case "prim": {
        const b = s.p === "string" ? "String" : s.p === "bool" ? "bool" : s.p === "float" ? "f64" : "i64"
        return s.nullable ? `Option<${b}>` : b
      }
      case "array": return s.nullable ? `Option<Vec<${t(s.item)}>>` : `Vec<${t(s.item)}>`
      case "object": {
        const b = s.name ?? "serde_json::Map<String, serde_json::Value>"
        return s.nullable ? `Option<${b}>` : b
      }
    }
  }
  const structs = objects.map((o) => {
    const names = fieldNames(o, (k) => snake(k), (n) => (RUST_NO_RAW.has(n) ? `${n}_` : RUST_KEYWORDS.has(n) ? `r#${n}` : n))
    const fields = o.fields.map((f, i) => {
      let type = t(f.shape)
      if (f.optional && !type.startsWith("Option<")) type = `Option<${type}>`
      const attrs = [
        names[i].replace(/^r#/, "") !== f.key && `rename = ${JSON.stringify(f.key)}`,
        f.optional && `skip_serializing_if = "Option::is_none"`,
      ].filter(Boolean)
      return `${attrs.length ? `    #[serde(${attrs.join(", ")})]\n` : ""}    pub ${names[i]}: ${type},`
    })
    return `#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${o.name} {\n${fields.join("\n")}\n}`
  })
  return `use serde::{Deserialize, Serialize};\n\n${structs.join("\n\n")}`
}

/** Dart identifiers are ASCII only: accents are dropped (é → e), other letters removed */
function ascii(name: string, fallback: string): string {
  const s = name.normalize("NFD").replace(/[^A-Za-z0-9_]/g, "")
  if (!s) return fallback
  return /^\d/.test(s) ? `${fallback}${s}` : s
}

function dart(objects: (Shape & { k: "object" })[]): string {
  // ASCII class names, kept unique
  const used = new Set<string>()
  const className = new Map<string, string>()
  for (const o of objects) {
    const base = ascii(o.name ?? "Root", "Type")
    let n = base
    for (let i = 2; used.has(n); i++) n = `${base}${i}`
    used.add(n)
    className.set(o.name ?? "Root", n)
  }
  const cls = (name: string) => className.get(name) ?? name
  const nul = (s: Shape) => s.k === "null" || ("nullable" in s && s.nullable)
  const t = (s: Shape): string => {
    switch (s.k) {
      case "null": case "any": return "dynamic"
      case "prim": return (s.p === "string" ? "String" : s.p === "bool" ? "bool" : s.p === "float" ? "double" : "int") + (s.nullable ? "?" : "")
      case "array": return `List<${t(s.item)}>${s.nullable ? "?" : ""}`
      case "object": return (s.name ? cls(s.name) : "Map<String, dynamic>") + (s.nullable ? "?" : "")
    }
  }
  /* Dart expression that turns the decoded value `e` into the field's type */
  const decode = (s: Shape, e: string, opt: boolean, depth = 0): string => {
    const q = opt || nul(s) ? "?" : ""
    switch (s.k) {
      case "null": case "any": return e
      case "prim":
        if (s.p === "float") return q ? `(${e} as num?)?.toDouble()` : `(${e} as num).toDouble()`
        return `${e} as ${s.p === "string" ? "String" : s.p === "bool" ? "bool" : "int"}${q}`
      case "array": {
        const v = depth ? `e${depth}` : "e"
        return `(${e} as List<dynamic>${q})${q}.map((${v}) => ${decode(s.item, v, false, depth + 1)}).toList()`
      }
      case "object":
        if (!s.name) return `${e} as Map<String, dynamic>${q}`
        return q ? `${e} == null ? null : ${cls(s.name)}.fromJson(${e} as Map<String, dynamic>)` : `${cls(s.name)}.fromJson(${e} as Map<String, dynamic>)`
    }
  }
  /* Dart expression that turns the field value `v` back into JSON-ready data */
  const encode = (s: Shape, v: string, opt: boolean, depth = 0): string => {
    const q = opt || nul(s) ? "?" : ""
    if (s.k === "object" && s.name) return `${v}${q}.toJson()`
    if (s.k !== "array") return v
    const x = depth ? `e${depth}` : "e"
    const inner = encode(s.item, x, false, depth + 1)
    return inner === x ? v : `${v}${q}.map((${x}) => ${inner}).toList()`
  }
  const classes = objects.map((o) => {
    const names = fieldNames(o, (k) => ascii(camel(k), "field"), (n) => (DART_KEYWORDS.has(n) ? `${n}_` : n))
    const types = o.fields.map((f) => {
      const type = t(f.shape)
      return f.optional && !type.endsWith("?") && type !== "dynamic" ? `${type}?` : type
    })
    const required = (i: number) => !types[i].endsWith("?") && types[i] !== "dynamic"
    const key = (k: string) => `'${k.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\$/g, "\\$")}'`
    const decls = o.fields.map((_, i) => `  final ${types[i]} ${names[i]};`)
    const ctor = o.fields.map((_, i) => `${required(i) ? "required " : ""}this.${names[i]}`)
    const from = o.fields.map((f, i) => `        ${names[i]}: ${decode(f.shape, `json[${key(f.key)}]`, f.optional)},`)
    const to = o.fields.map((f, i) => `        ${key(f.key)}: ${encode(f.shape, names[i], f.optional)},`)
    const name = cls(o.name ?? "Root")
    return [
      `class ${name} {`,
      ...decls,
      "",
      `  const ${name}({${ctor.join(", ")}});`,
      "",
      `  factory ${name}.fromJson(Map<String, dynamic> json) => ${name}(`,
      ...from,
      "      );",
      "",
      "  Map<String, dynamic> toJson() => {",
      ...to,
      "      };",
      "}",
    ].join("\n")
  })
  return classes.join("\n\n")
}

const GENERATORS: Record<CodeLanguage, (o: (Shape & { k: "object" })[]) => string> = { typescript, go, java, csharp, python, kotlin, swift, rust, dart }

/* ---------------- TOOL ---------------- */

export function jsonToCode(input: string, language: CodeLanguage, rootName = "Root"): ToolResult {
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  let shape = infer(parsed.value)
  let note: string | undefined
  if (shape.k === "array") {
    let depth = 0
    while (shape.k === "array") { shape = shape.item; depth++ }
    if (shape.k !== "object" || shape.fields.length === 0) {
      return fail("The array holds no objects, so there are no fields to describe. Paste an object, or an array of objects.")
    }
    note = `The JSON is ${depth > 1 ? "a nested array" : "an array"}, so ${rootName} describes one item; fields missing from some items are optional.`
  } else if (shape.k !== "object") {
    return fail("Paste a JSON object or an array of objects; a single string, number, boolean or null has no fields to describe.")
  } else if (shape.fields.length === 0) {
    return fail("The object is empty, so there are no fields to describe.")
  }
  const { objects } = nameTypes(shape, rootName)
  const code = GENERATORS[language](objects)
  const count = objects.length
  const summary = `Generated ${count} ${count === 1 ? "type" : "types"} from the sample.`
  return ok(code, note ? `${summary} ${note}` : summary)
}

/* ---------------- JSON SCHEMA ---------------- */

const SCHEMA_TYPE: Record<Prim, string> = { string: "string", int: "integer", float: "number", bool: "boolean" }

function toSchema(s: Shape): Record<string, unknown> {
  const withNull = (type: string, nullable: boolean) => (nullable ? [type, "null"] : type)
  switch (s.k) {
    case "null": return { type: "null" }
    case "any": return {}
    case "prim": return { type: withNull(SCHEMA_TYPE[s.p], s.nullable), ...(s.format ? { format: s.format } : {}) }
    case "array": {
      const emptyItems = s.item.k === "any" && !s.item.nullable
      return { type: withNull("array", s.nullable), ...(emptyItems ? {} : { items: toSchema(s.item) }) }
    }
    case "object": {
      if (!s.fields.length) return { type: withNull("object", s.nullable) }
      const properties: Record<string, unknown> = {}
      for (const f of s.fields) properties[f.key] = toSchema(f.shape)
      const required = s.fields.filter((f) => !f.optional).map((f) => f.key)
      return { type: withNull("object", s.nullable), properties, ...(required.length ? { required } : {}) }
    }
  }
}

/**
 * JSON → JSON Schema (draft 2020-12) from one sample: types, nested
 * properties, required keys (present in every array item), nullable
 * fields and common string formats.
 */
export function jsonToSchema(input: string): ToolResult {
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  const shape = infer(parsed.value)
  const schema = { $schema: "https://json-schema.org/draft/2020-12/schema", ...toSchema(shape) }
  let objects = 0, formats = 0
  const count = (s: Shape) => {
    if (s.k === "array") count(s.item)
    if (s.k === "prim" && s.format) formats++
    if (s.k === "object") { objects++; s.fields.forEach((f) => count(f.shape)) }
  }
  count(shape)
  const parts = [`Inferred a draft 2020-12 schema describing ${objects} ${objects === 1 ? "object" : "objects"}`]
  if (formats) parts.push(`${formats} string ${formats === 1 ? "format" : "formats"}`)
  return ok(JSON.stringify(schema, null, 2), `${parts.join(" and ")}.`)
}
