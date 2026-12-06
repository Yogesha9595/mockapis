import { fail, lineAt, ok, type ToolResult } from "./types"
import { minifyXmlText } from "./xmlMinify"

/**
 * XML validator: checks well-formedness strictly and summarises the document.
 *
 * The structural check (nesting, one root, attribute duplicates, stray < and &)
 * is shared with the other XML tools. On top of it this module checks the rules
 * lenient parsers let through: quoted attribute values, names, undefined
 * entities, character references, comments, the XML declaration's position and
 * namespace prefixes. It does not validate against a DTD or an XSD schema.
 */

const NAME = /^[\p{L}_:][\p{L}\p{M}\p{N}._:\-·]*$/u
const PREDEFINED = new Set(["amp", "lt", "gt", "quot", "apos"])
const MAX_ISSUES = 10

/** Code points allowed by the XML 1.0 Char production */
const isXmlChar = (c: number) =>
  c === 0x9 || c === 0xa || c === 0xd || (c >= 0x20 && c <= 0xd7ff) || (c >= 0xe000 && c <= 0xfffd) || (c >= 0x10000 && c <= 0x10ffff)

type Summary = {
  root: string
  elements: number
  attributes: number
  depth: number
  namespaces: Set<string>
  declaration: string | null
  doctype: boolean
}

function scan(input: string): { issues: string[]; summary: Summary } {
  const issues: string[] = []
  const issue = (message: string, at: number) => {
    if (issues.length < MAX_ISSUES + 1) issues.push(`${message} (line ${lineAt(input, at)})`)
  }
  const summary: Summary = { root: "", elements: 0, attributes: 0, depth: 0, namespaces: new Set(), declaration: null, doctype: false }
  const start = input.charCodeAt(0) === 0xfeff ? 1 : 0
  const doctype = /<!DOCTYPE/i.test(input)
  summary.doctype = doctype

  /** Entity and character references in text or an attribute value at offset `at` */
  const checkRefs = (s: string, at: number) => {
    for (const m of s.matchAll(/&(#x[0-9A-Fa-f]+|#\d+|[^\s&;]+);/g)) {
      const ref = m[1]
      if (ref.startsWith("#")) {
        const code = ref[1] === "x" || ref[1] === "X" ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10)
        if (!isXmlChar(code)) issue(`&${ref}; refers to a character that XML does not allow`, at + (m.index ?? 0))
      } else if (!PREDEFINED.has(ref) && !doctype) {
        issue(
          `&${ref}; is not defined in XML. Only &amp; &lt; &gt; &quot; and &apos; are built in; use a numeric reference such as &#160; instead`,
          at + (m.index ?? 0),
        )
      }
    }
  }

  const scopes: Set<string>[] = [new Set(["xml", "xmlns"])]
  const declared = (prefix: string) => scopes.some((s) => s.has(prefix))
  const end = (from: number, token: string) => {
    const e = input.indexOf(token, from)
    return e === -1 ? input.length : e
  }

  let i = start
  while (i < input.length) {
    if (input.startsWith("<!--", i)) {
      const e = end(i + 4, "-->")
      const body = input.slice(i + 4, e)
      if (body.includes("--") || body.endsWith("-")) issue("A comment may not contain two hyphens in a row (--) or end with a hyphen", i)
      i = e + 3
    } else if (input.startsWith("<![CDATA[", i)) {
      i = end(i + 9, "]]>") + 3
    } else if (input.startsWith("<?", i)) {
      const e = end(i + 2, "?>")
      const body = input.slice(i + 2, e)
      const target = body.match(/^[^\s?]*/)?.[0] ?? ""
      if (target === "xml") {
        if (i !== start) issue("The XML declaration <?xml …?> must be the very first thing in the file, with nothing before it", i)
        const version = /version\s*=\s*["']([^"']*)["']/.exec(body)?.[1]
        const encoding = /encoding\s*=\s*["']([^"']*)["']/.exec(body)?.[1]
        if (!version) issue('The XML declaration needs a version, as in <?xml version="1.0"?>', i)
        summary.declaration = `version ${version ?? "?"}${encoding ? `, encoding ${encoding}` : ""}`
      } else if (target.toLowerCase() === "xml") {
        issue(`<?${target} must be written in lowercase as <?xml`, i)
      }
      i = e + 2
    } else if (input.startsWith("<!", i)) {
      let j = i + 2
      let depth = 0
      while (j < input.length) {
        const c = input[j]
        if (c === "[") depth++
        else if (c === "]") depth--
        else if (c === ">" && depth <= 0) break
        j++
      }
      i = j + 1
    } else if (input.startsWith("</", i)) {
      if (scopes.length > 1) scopes.pop()
      i = end(i, ">") + 1
    } else if (input[i] === "<") {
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
      if (!NAME.test(name)) issue(`"${name}" is not a valid element name; names start with a letter or underscore`, i)

      // attributes, one at a time; anything left over is a syntax error
      const scope = new Set<string>()
      const attrNames: string[] = []
      const re = /\s+([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/y
      let pos = name.length
      re.lastIndex = pos
      for (let m = re.exec(body); m; m = re.exec(body)) {
        const attr = m[1]
        const value = m[3] ?? m[4] ?? ""
        if (!NAME.test(attr)) issue(`"${attr}" is not a valid attribute name in <${name}>`, i)
        if (attr === "xmlns") summary.namespaces.add(value ? `default: ${value}` : "default: (none)")
        else if (attr.startsWith("xmlns:")) {
          scope.add(attr.slice(6))
          summary.namespaces.add(`${attr.slice(6)}: ${value}`)
        }
        attrNames.push(attr)
        checkRefs(value, i)
        pos = re.lastIndex
      }
      const rest = body.slice(pos)
      if (rest.trim()) {
        const unquoted = /^\s+([^\s=/>]+)\s*=\s*[^"'\s]/.exec(rest)
        const bare = /^\s+([^\s=/>]+)(\s|$)/.exec(rest)
        if (unquoted) issue(`The value of attribute "${unquoted[1]}" in <${name}> must be in quotes`, i)
        else if (bare) issue(`Attribute "${bare[1]}" in <${name}> has no value; XML needs ${bare[1]}="…"`, i)
        else issue(`Unexpected characters in the <${name}> tag: ${rest.trim().slice(0, 20)}`, i)
      }

      scopes.push(scope)
      for (const n of [name, ...attrNames.filter((a) => a !== "xmlns" && !a.startsWith("xmlns:"))]) {
        const prefix = n.includes(":") ? n.split(":")[0] : null
        if (prefix && !declared(prefix)) issue(`The namespace prefix "${prefix}" in ${n === name ? `<${name}>` : `attribute ${n}`} is not declared with xmlns:${prefix}`, i)
      }
      if (selfClosing) scopes.pop()

      summary.elements++
      summary.attributes += attrNames.length
      if (!summary.root) summary.root = name
      summary.depth = Math.max(summary.depth, scopes.length - (selfClosing ? 0 : 1))
      i = j + 1
    } else {
      const e = end(i, "<")
      checkRefs(input.slice(i, e), i)
      i = e
    }
  }
  return { issues, summary }
}

export function validateXml(input: string): ToolResult {
  if (!input.trim()) return fail("Paste the XML you want to validate first.")
  const structure = minifyXmlText(input, { checkAttributeSyntax: false }) // attribute syntax is listed with the other errors below
  if (!structure.ok) return fail(`Invalid XML (1 error):\n- ${structure.error}\nChecking stops at the first structural error; fix it and validate again.`)

  const { issues, summary } = scan(input)
  if (issues.length) {
    const shown = issues.slice(0, MAX_ISSUES).map((s) => `- ${s}`)
    const more = issues.length > MAX_ISSUES ? ["- …and more; fix these and validate again"] : []
    const count = issues.length > MAX_ISSUES ? `more than ${MAX_ISSUES}` : String(issues.length)
    return fail(`Invalid XML (${count} ${issues.length === 1 ? "error" : "errors"}):\n${[...shown, ...more].join("\n")}`)
  }

  const s = summary
  const lines = [
    "Valid XML: the document is well-formed.",
    `Root element: <${s.root}>`,
    `Elements: ${s.elements.toLocaleString("en-US")}, attributes: ${s.attributes.toLocaleString("en-US")}, deepest nesting: ${s.depth} ${s.depth === 1 ? "level" : "levels"}`,
    `XML declaration: ${s.declaration ?? "none"}`,
    `Namespaces: ${s.namespaces.size ? [...s.namespaces].join("; ") : "none"}`,
  ]
  return ok(lines.join("\n"), s.doctype ? "The DOCTYPE was not used: entities it declares are accepted, but the document is not checked against the DTD." : undefined)
}
