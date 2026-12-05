import { fail, ok, type ToolResult } from "./types"
import { minifyXmlText } from "./xmlMinify"
import { parseJson } from "./json"

/**
 * XML formatter, XML → JSON and JSON → XML.
 * Well-formedness is checked by the XML minifier first, so every XML tool
 * reports the same errors (with line numbers). The small parser below then
 * only has to handle well-formed input.
 */

type Attr = { name: string; value: string; quote: '"' | "'" }
export type XmlNode =
  | { type: "element"; name: string; attrs: Attr[]; children: XmlNode[]; selfClosing: boolean }
  | { type: "text"; value: string }
  | { type: "cdata"; value: string }
  | { type: "comment"; value: string }
  | { type: "other"; value: string } // XML declaration, processing instruction, DOCTYPE

const ATTR = /([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/g

function parseAttrs(raw: string): Attr[] {
  const attrs: Attr[] = []
  for (const m of raw.matchAll(ATTR)) {
    attrs.push({ name: m[1], value: m[3] ?? m[4] ?? "", quote: m[3] !== undefined ? '"' : "'" })
  }
  return attrs
}

/** Parse well-formed XML into a list of top-level nodes. */
export function parseXml(input: string): { ok: true; nodes: XmlNode[] } | { ok: false; error: string } {
  if (!input.trim()) return { ok: false, error: "Enter some XML first." }
  const check = minifyXmlText(input)
  if (!check.ok) return check

  const root: XmlNode[] = []
  const stack: Extract<XmlNode, { type: "element" }>[] = []
  const add = (n: XmlNode) => (stack.length ? stack[stack.length - 1].children : root).push(n)
  let i = input.charCodeAt(0) === 0xfeff ? 1 : 0

  while (i < input.length) {
    if (input.startsWith("<!--", i)) {
      const end = input.indexOf("-->", i + 4)
      add({ type: "comment", value: input.slice(i + 4, end) })
      i = end + 3
    } else if (input.startsWith("<![CDATA[", i)) {
      const end = input.indexOf("]]>", i + 9)
      add({ type: "cdata", value: input.slice(i + 9, end) })
      i = end + 3
    } else if (input.startsWith("<?", i)) {
      const end = input.indexOf("?>", i + 2)
      add({ type: "other", value: input.slice(i, end + 2) })
      i = end + 2
    } else if (input.startsWith("<!", i)) {
      // DOCTYPE, possibly with an internal subset in [ ]
      let j = i + 2
      let depth = 0
      while (j < input.length) {
        const c = input[j]
        if (c === "[") depth++
        else if (c === "]") depth--
        else if (c === ">" && depth <= 0) break
        j++
      }
      add({ type: "other", value: input.slice(i, j + 1) })
      i = j + 1
    } else if (input.startsWith("</", i)) {
      const end = input.indexOf(">", i)
      stack.pop()
      i = end + 1
    } else if (input[i] === "<") {
      // Find the end of the tag, skipping ">" inside quoted attribute values
      let j = i + 1
      let q: string | null = null
      while (j < input.length) {
        const c = input[j]
        if (q) {
          if (c === q) q = null
        } else if (c === '"' || c === "'") q = c
        else if (c === ">") break
        j++
      }
      const inner = input.slice(i + 1, j)
      const selfClosing = inner.trimEnd().endsWith("/")
      const body = selfClosing ? inner.trimEnd().slice(0, -1) : inner
      const name = body.match(/^[^\s/>]+/)?.[0] ?? ""
      const el: XmlNode = { type: "element", name, attrs: parseAttrs(body.slice(name.length)), children: [], selfClosing }
      add(el)
      if (!selfClosing) stack.push(el)
      i = j + 1
    } else {
      const end = input.indexOf("<", i)
      const stop = end === -1 ? input.length : end
      add({ type: "text", value: input.slice(i, stop) })
      i = stop
    }
  }
  return { ok: true, nodes: root }
}

/* ---------------- FORMAT ---------------- */

const isBlank = (n: XmlNode) => n.type === "text" && n.value.trim() === ""

function attrsToString(attrs: Attr[]): string {
  return attrs.map((a) => ` ${a.name}=${a.quote}${a.value}${a.quote}`).join("")
}

/** Serialise a node exactly, without changing any whitespace (used for mixed content and xml:space="preserve"). */
function raw(n: XmlNode): string {
  switch (n.type) {
    case "text":
      return n.value
    case "cdata":
      return `<![CDATA[${n.value}]]>`
    case "comment":
      return `<!--${n.value}-->`
    case "other":
      return n.value
    case "element":
      return n.selfClosing
        ? `<${n.name}${attrsToString(n.attrs)}/>`
        : `<${n.name}${attrsToString(n.attrs)}>${n.children.map(raw).join("")}</${n.name}>`
  }
}

function formatNode(n: XmlNode, pad: string, unit: string, out: string[]): void {
  if (n.type === "text") {
    if (n.value.trim()) out.push(pad + n.value.trim())
    return
  }
  if (n.type !== "element") {
    out.push(pad + raw(n))
    return
  }
  const open = `<${n.name}${attrsToString(n.attrs)}`
  if (n.selfClosing) {
    out.push(`${pad}${open}/>`)
    return
  }
  const kids = n.children.filter((c) => !isBlank(c))
  const preserve = n.attrs.some((a) => a.name === "xml:space" && a.value === "preserve")
  const hasElements = kids.some((c) => c.type === "element")
  const hasText = kids.some((c) => c.type === "text" || c.type === "cdata")

  if (kids.length === 0) {
    out.push(`${pad}${open}></${n.name}>`)
  } else if (preserve || (hasText && hasElements) || !hasElements) {
    // Text-only, mixed content or preserved whitespace: keep the content exactly as written
    out.push(`${pad}${open}>${n.children.map(raw).join("")}</${n.name}>`)
  } else {
    out.push(`${pad}${open}>`)
    for (const c of kids) formatNode(c, pad + unit, unit, out)
    out.push(`${pad}</${n.name}>`)
  }
}

/** Pretty-print XML. Text, attribute values, CDATA and comments are kept exactly. */
export function formatXml(input: string, indent: number | string = 2): ToolResult {
  const parsed = parseXml(input)
  if (!parsed.ok) return fail(parsed.error)
  const unit = typeof indent === "number" ? " ".repeat(indent) : indent
  const out: string[] = []
  for (const n of parsed.nodes) formatNode(n, "", unit, out)
  return ok(out.join("\n"))
}

/* ---------------- XML → JSON ---------------- */

const XML_ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }

/** Decode the five XML entities and numeric references; other (DTD-defined) entities are left as written. */
export function decodeXmlEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[A-Za-z][\w.-]*);/g, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m
    }
    return XML_ENTITIES[e] ?? m
  })
}

function elementToJson(el: Extract<XmlNode, { type: "element" }>): unknown {
  const obj: Record<string, unknown> = {}
  for (const a of el.attrs) obj[`@${a.name}`] = decodeXmlEntities(a.value)

  let text = ""
  const lists = new Set<string>() // element names already turned into arrays
  for (const c of el.children) {
    if (c.type === "text") text += decodeXmlEntities(c.value)
    else if (c.type === "cdata") text += c.value
    else if (c.type === "element") {
      const v = elementToJson(c)
      if (!(c.name in obj)) obj[c.name] = v
      else if (lists.has(c.name)) (obj[c.name] as unknown[]).push(v)
      else {
        obj[c.name] = [obj[c.name], v]
        lists.add(c.name)
      }
    }
  }
  const hasElements = el.children.some((c) => c.type === "element")
  const trimmed = hasElements ? text.trim() : text
  if (Object.keys(obj).length === 0) return hasElements ? {} : trimmed
  if (trimmed.trim()) obj["#text"] = trimmed.trim()
  return obj
}

/** XML → JSON: attributes as "@name", repeated elements as arrays, text next to attributes or children as "#text". */
export function xmlToJson(input: string, indent: number | string = 2): ToolResult {
  const parsed = parseXml(input)
  if (!parsed.ok) return fail(parsed.error)
  const root = parsed.nodes.find((n): n is Extract<XmlNode, { type: "element" }> => n.type === "element")
  if (!root) return fail("No root element was found.")
  return ok(JSON.stringify({ [root.name]: elementToJson(root) }, null, indent))
}

/* ---------------- JSON → XML ---------------- */

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, "&quot;")

/** A valid XML name made from a JSON key: invalid characters become "_", a leading digit gets "_" in front. */
function xmlName(key: string): string {
  let name = key.replace(/[^\w.-]/g, "_")
  if (!/^[A-Za-z_]/.test(name)) name = `_${name}`
  return name
}

function primitive(v: unknown): string {
  return typeof v === "string" ? v : String(v)
}

/** JSON → XML. "@key" becomes an attribute, "#text" the element's text, arrays repeat the element. */
export function jsonToXml(input: string): ToolResult {
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  const value = parsed.value
  const renamed = new Set<string>()
  const name = (k: string) => {
    const n = xmlName(k)
    if (n !== k) renamed.add(`${k} → ${n}`)
    return n
  }

  const lines: string[] = ['<?xml version="1.0" encoding="UTF-8"?>']
  const emit = (tag: string, v: unknown, pad: string): void => {
    if (Array.isArray(v)) {
      for (const item of v) emit(Array.isArray(item) ? "item" : tag, item, pad)
      return
    }
    if (v === null || v === undefined) {
      lines.push(`${pad}<${tag}/>`)
      return
    }
    if (typeof v !== "object") {
      lines.push(`${pad}<${tag}>${escapeText(primitive(v))}</${tag}>`)
      return
    }
    const entries = Object.entries(v as Record<string, unknown>)
    const attrs = entries
      .filter(([k, x]) => k.startsWith("@") && k.length > 1 && (x === null || typeof x !== "object"))
      .map(([k, x]) => ` ${name(k.slice(1))}="${escapeAttr(x === null ? "" : primitive(x))}"`)
      .join("")
    const text = entries.find(([k]) => k === "#text")?.[1]
    const children = entries.filter(([k]) => !(k.startsWith("@") && k.length > 1) && k !== "#text")
    if (children.length === 0) {
      lines.push(text === undefined || text === null ? `${pad}<${tag}${attrs}/>` : `${pad}<${tag}${attrs}>${escapeText(primitive(text))}</${tag}>`)
      return
    }
    lines.push(`${pad}<${tag}${attrs}>`)
    if (text !== undefined && text !== null) lines.push(`${pad}  ${escapeText(primitive(text))}`)
    for (const [k, x] of children) emit(name(k), x, pad + "  ")
    lines.push(`${pad}</${tag}>`)
  }

  const obj = value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
  const keys = obj ? Object.keys(obj) : []
  if (obj && keys.length === 1 && !keys[0].startsWith("@") && keys[0] !== "#text" && !Array.isArray(obj[keys[0]])) {
    emit(name(keys[0]), obj[keys[0]], "")
  } else {
    emit("root", Array.isArray(value) ? { item: value } : value, "")
  }

  const note = renamed.size
    ? `Renamed ${renamed.size === 1 ? "a key" : `${renamed.size} keys`} that can't be XML names: ${[...renamed].slice(0, 3).join(", ")}${renamed.size > 3 ? ", …" : ""}.`
    : undefined
  return ok(lines.join("\n"), note)
}
