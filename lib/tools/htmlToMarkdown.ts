import { NAMED_ENTITIES } from "./htmlEscape"
import { fail, ok, type ToolResult } from "./types"

/**
 * HTML → Markdown (CommonMark plus GitHub tables, strikethrough and task lists).
 * Uses its own forgiving HTML parser, so it runs the same in the browser and in
 * Node, and never loads images, scripts or styles from the input.
 */

type El = { tag: string; attrs: Record<string, string>; children: Child[] }
type Child = El | string

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])
const RAW = new Set(["script", "style", "textarea", "title", "noscript", "template"])
const DROPPED = new Set(["script", "style", "head", "title", "noscript", "template", "iframe", "object", "embed", "svg", "canvas", "video", "audio", "select", "button", "meta", "link", "base"])
const BLOCK = new Set([
  "address", "article", "aside", "blockquote", "body", "center", "dd", "details", "dialog", "div", "dl", "dt", "fieldset",
  "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup", "hr", "html", "li",
  "main", "nav", "ol", "p", "pre", "section", "summary", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul", "caption",
])
/** Opening one of these closes an open <p>, as in browsers */
const CLOSES_P = new Set([...BLOCK].filter((t) => !["li", "dd", "dt", "td", "th", "tr", "tbody", "thead", "tfoot", "caption", "body", "html", "summary"].includes(t)))

/* ---------------- PARSING ---------------- */

function decode(text: string): string {
  return text.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[A-Za-z][A-Za-z0-9]*);?/g, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : m
    }
    const c = NAMED_ENTITIES[e]
    return c !== undefined && (m.endsWith(";") || ["amp", "lt", "gt", "quot", "nbsp"].includes(e)) ? c : m
  })
}

const ATTR = /\s*([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/y

export function parseHtml(html: string): { root: El; dropped: Set<string> } {
  const root: El = { tag: "#root", attrs: {}, children: [] }
  const stack: El[] = [root]
  const dropped = new Set<string>()
  const top = () => stack[stack.length - 1]
  const popTo = (i: number) => stack.splice(i)

  /** Index in the stack of the nearest `tag`, stopping at any of `stop` */
  const find = (tags: string[], stop: string[]) => {
    for (let i = stack.length - 1; i > 0; i--) {
      if (tags.includes(stack[i].tag)) return i
      if (stop.includes(stack[i].tag)) return -1
    }
    return -1
  }

  const open = (tag: string, attrs: Record<string, string>) => {
    if (tag === "li") { const i = find(["li"], ["ul", "ol"]); if (i > 0) popTo(i) }
    if (tag === "dt" || tag === "dd") { const i = find(["dt", "dd"], ["dl"]); if (i > 0) popTo(i) }
    if (tag === "tr") { const i = find(["tr"], ["table"]); if (i > 0) popTo(i) }
    if (tag === "td" || tag === "th") { const i = find(["td", "th"], ["tr", "table"]); if (i > 0) popTo(i) }
    if (["thead", "tbody", "tfoot"].includes(tag)) { const i = find(["thead", "tbody", "tfoot"], ["table"]); if (i > 0) popTo(i) }
    if (CLOSES_P.has(tag)) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === "p") { popTo(i); break }
        if (BLOCK.has(stack[i].tag)) break
      }
    }
    const el: El = { tag, attrs, children: [] }
    top().children.push(el)
    if (!VOID.has(tag)) stack.push(el)
    return el
  }

  let i = 0
  while (i < html.length) {
    const lt = html.indexOf("<", i)
    if (lt < 0) { top().children.push(decode(html.slice(i))); break }
    if (lt > i) top().children.push(decode(html.slice(i, lt)))
    i = lt
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4)
      i = end < 0 ? html.length : end + 3
      continue
    }
    if (html[i + 1] === "!" || html[i + 1] === "?") {
      const end = html.indexOf(">", i)
      i = end < 0 ? html.length : end + 1
      continue
    }
    const close = /^<\/([A-Za-z][A-Za-z0-9-]*)\s*>/.exec(html.slice(i, i + 200))
    if (close) {
      const tag = close[1].toLowerCase()
      const at = find([tag], [])
      if (at > 0) popTo(at)
      i += close[0].length
      continue
    }
    const name = /^<([A-Za-z][A-Za-z0-9-]*)/.exec(html.slice(i, i + 100))
    if (!name) { top().children.push("<"); i++; continue }
    const tag = name[1].toLowerCase()
    let j = i + name[0].length
    const attrs: Record<string, string> = {}
    for (;;) {
      ATTR.lastIndex = j
      const m = ATTR.exec(html)
      if (!m) break
      const key = m[1].toLowerCase()
      if (!(key in attrs)) attrs[key] = decode(m[2] ?? m[3] ?? m[4] ?? "")
      j = ATTR.lastIndex
    }
    const gt = html.indexOf(">", j)
    const selfClosing = gt > 0 && html[gt - 1] === "/"
    i = gt < 0 ? html.length : gt + 1
    if (DROPPED.has(tag)) dropped.add(tag)
    const el = open(tag, attrs)
    if (RAW.has(tag)) {
      const end = html.toLowerCase().indexOf(`</${tag}`, i)
      const body = html.slice(i, end < 0 ? html.length : end)
      if (tag === "textarea" || tag === "title") el.children.push(decode(body))
      stack.pop()
      i = end < 0 ? html.length : html.indexOf(">", end) + 1 || html.length
    } else if (selfClosing && !VOID.has(tag) && top() === el) {
      stack.pop()
    }
  }
  return { root, dropped }
}

/* ---------------- RENDERING ---------------- */

const BR = "\uE000" // a hard line break, written as two trailing spaces at the end
const CODE = "\uE001" // placeholder for a fenced code block, restored last

type Ctx = { code: string[] }

const isEl = (c: Child): c is El => typeof c !== "string"

function escapeText(t: string): string {
  return t.replace(/[\\`*_[\]<]/g, "\\$&").replace(/&(?=#?\w+;)/g, "&amp;")
}

/** Text that would start a heading, list, quote or rule at the start of a line */
function escapeLineStart(line: string): string {
  return line
    .replace(/^(#{1,6})(?=\s|$)/, "\\$1")
    .replace(/^([-+])(?=\s)/, "\\$1")
    .replace(/^(\d{1,9})([.)])(?=\s)/, "$1\\$2")
    .replace(/^>/, "\\>")
    .replace(/^(-{3,}|={3,})\s*$/, "\\$1")
}

/** Collapses inline whitespace into a clean paragraph */
function paragraph(s: string): string {
  return s
    .replace(/[ \t\r\n\f]+/g, (m) => (m.includes(BR) ? m : " "))
    .replace(/ *\uE000 */g, BR)
    .trim()
    .replace(/^\uE000+|\uE000+$/g, "")
    .replace(/\uE000/g, `${BR}\n`)
    .split("\n")
    .map((l) => escapeLineStart(l.trim()))
    .join("\n")
}

function textOf(c: Child): string {
  if (!isEl(c)) return c
  if (c.tag === "br") return "\n"
  if (DROPPED.has(c.tag)) return ""
  return c.children.map(textOf).join("")
}

function wrap(inner: string, mark: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!
  return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : inner
}

function inlineCode(text: string): string {
  const t = text.replace(/[ \t\r\n\f]+/g, " ")
  if (!t.trim()) return ""
  const longest = Math.max(0, ...(t.match(/`+/g) ?? []).map((r) => r.length))
  const fence = "`".repeat(longest + 1)
  const pad = t.startsWith("`") || t.endsWith("`") ? " " : ""
  return `${fence}${pad}${t}${pad}${fence}`
}

function url(href: string): string {
  return href.trim().replace(/ /g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29")
}

const title = (el: El) => (el.attrs.title ? ` "${el.attrs.title.replace(/"/g, '\\"')}"` : "")

function inline(c: Child, ctx: Ctx): string {
  if (!isEl(c)) return escapeText(c.replace(/\u00a0/g, " "))
  const kids = () => c.children.map((k) => inline(k, ctx)).join("")
  switch (c.tag) {
    case "br": return BR
    case "strong": case "b": return wrap(kids(), "**")
    case "em": case "i": case "cite": case "dfn": return wrap(kids(), "*")
    case "del": case "s": case "strike": return wrap(kids(), "~~")
    case "code": case "kbd": case "samp": case "tt": return inlineCode(textOf(c))
    case "q": return `"${kids()}"`
    case "img": {
      const src = c.attrs.src
      if (!src) return ""
      return `![${escapeText(c.attrs.alt ?? "").replace(/\s+/g, " ")}](${url(src)}${title(c)})`
    }
    case "a": {
      const inner = kids().trim()
      const href = c.attrs.href?.trim()
      if (!href || /^javascript:/i.test(href)) return inner
      if (!inner) return /^(https?:|mailto:)/i.test(href) ? `<${href}>` : ""
      if (inner === escapeText(href) && /^(https?:|mailto:)/i.test(href) && !title(c)) return `<${href}>`
      return `[${inner}](${url(href)}${title(c)})`
    }
    case "input":
      return c.attrs.type?.toLowerCase() === "checkbox" ? ("checked" in c.attrs ? "[x] " : "[ ] ") : ""
    default:
      if (DROPPED.has(c.tag)) return ""
      return BLOCK.has(c.tag) ? ` ${kids()} ` : kids()
  }
}

function block(children: Child[], ctx: Ctx): string {
  const parts: string[] = []
  let buf = ""
  const flush = () => {
    const p = paragraph(buf)
    if (p) parts.push(p)
    buf = ""
  }
  for (const c of children) {
    if (isEl(c) && BLOCK.has(c.tag)) {
      flush()
      const b = blockElement(c, ctx)
      if (b) parts.push(b)
    } else {
      buf += inline(c, ctx)
    }
  }
  flush()
  return parts.join("\n\n")
}

function indent(text: string, first: string, rest: string): string {
  return text
    .split("\n")
    .map((l, i) => (i === 0 ? first + l : l ? rest + l : ""))
    .join("\n")
}

function list(el: El, ctx: Ctx): string {
  const ordered = el.tag === "ol"
  let n = ordered ? Number.parseInt(el.attrs.start ?? "1", 10) : 1
  if (!Number.isFinite(n)) n = 1
  const items: string[] = []
  let loose = false
  for (const c of el.children) {
    if (!isEl(c)) continue
    if (c.tag !== "li") {
      // a list nested directly in a list belongs to the previous item
      const b = blockElement(c, ctx)
      if (b && items.length) items[items.length - 1] += "\n" + indent(b, "  ", "  ")
      continue
    }
    if (c.children.some((k) => isEl(k) && k.tag === "p")) loose = true
    let body = block(c.children, ctx)
    if (!loose) body = body.replace(/\n\n/g, "\n")
    const marker = ordered ? `${n++}.` : "-"
    items.push(indent(body || "", `${marker} `, " ".repeat(marker.length + 1)))
  }
  return items.join(loose ? "\n\n" : "\n")
}

function table(el: El, ctx: Ctx): string {
  const rows: El[] = []
  const collect = (e: El) => {
    for (const c of e.children) {
      if (!isEl(c)) continue
      if (c.tag === "tr") rows.push(c)
      else if (["thead", "tbody", "tfoot"].includes(c.tag)) collect(c)
    }
  }
  collect(el)
  if (rows.length === 0) return block(el.children, ctx)
  const cellsOf = (r: El) => r.children.filter((c): c is El => isEl(c) && (c.tag === "td" || c.tag === "th"))
  const cols = Math.max(...rows.map((r) => cellsOf(r).length))
  if (cols === 0) return ""
  const text = (cell: El) =>
    paragraph(cell.children.map((k) => inline(k, ctx)).join(""))
      .replace(new RegExp(`${BR}\\n`, "g"), "<br>")
      .replace(/\n/g, " ")
      .replace(/\|/g, "\\|")
  const line = (cells: string[]) => `| ${Array.from({ length: cols }, (_, i) => cells[i] ?? "").join(" | ")} |`
  const header = cellsOf(rows[0])
  const align = Array.from({ length: cols }, (_, i) => {
    const cell = header[i]
    const a = (cell?.attrs.align ?? /text-align:\s*(left|center|right)/i.exec(cell?.attrs.style ?? "")?.[1] ?? "").toLowerCase()
    return a === "center" ? ":---:" : a === "right" ? "---:" : a === "left" ? ":---" : "---"
  })
  const out = [line(header.map(text)), `| ${align.join(" | ")} |`, ...rows.slice(1).map((r) => line(cellsOf(r).map(text)))]
  const caption = el.children.find((c): c is El => isEl(c) && c.tag === "caption")
  return caption ? `${paragraph(caption.children.map((k) => inline(k, ctx)).join(""))}\n\n${out.join("\n")}` : out.join("\n")
}

function blockElement(el: El, ctx: Ctx): string {
  switch (el.tag) {
    case "h1": case "h2": case "h3": case "h4": case "h5": case "h6": {
      const text = paragraph(el.children.map((k) => inline(k, ctx)).join("")).replace(new RegExp(`${BR}\\n`, "g"), " ").replace(/\n/g, " ")
      return text ? `${"#".repeat(Number(el.tag[1]))} ${text.replace(/^\\(?=#)/, "")}` : ""
    }
    case "hr": return "---"
    case "pre": {
      const code = el.children.find((c): c is El => isEl(c) && c.tag === "code")
      const cls = `${el.attrs.class ?? ""} ${code?.attrs.class ?? ""}`
      const lang = /(?:^|\s)(?:language|lang)-([\w+#.-]+)/.exec(cls)?.[1] ?? ""
      const text = textOf(el).replace(/^\n/, "").replace(/\n+$/, "")
      const longest = Math.max(0, ...(text.match(/`{3,}/g) ?? []).map((r) => r.length))
      const fence = "`".repeat(Math.max(3, longest + 1))
      ctx.code.push(`${fence}${lang}\n${text}\n${fence}`)
      return `${CODE}${ctx.code.length - 1}${CODE}`
    }
    case "ul": case "ol": return list(el, ctx)
    case "li": return indent(block(el.children, ctx), "- ", "  ")
    case "blockquote": {
      const inner = block(el.children, ctx)
      return inner ? inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n") : ""
    }
    case "table": return table(el, ctx)
    case "dt": {
      const t = paragraph(el.children.map((k) => inline(k, ctx)).join(""))
      return t ? `**${t}**` : ""
    }
    default:
      return DROPPED.has(el.tag) ? "" : block(el.children, ctx)
  }
}

/** Puts fenced code back, carrying the list or quote prefix of its line onto every line */
function restoreCode(md: string, code: string[]): string {
  return md.replace(new RegExp(`^(.*?)${CODE}(\\d+)${CODE}$`, "gm"), (_m, prefix: string, n: string) => {
    const rest = prefix.replace(/[-*+](?= )|\d+\.(?= )/g, (x) => " ".repeat(x.length))
    return code[Number(n)]
      .split("\n")
      .map((l, i) => (i === 0 ? prefix + l : l ? rest + l : rest.trimEnd()))
      .join("\n")
  })
}

function listTags(tags: string[]): string {
  const t = [...tags].sort()
  return t.length <= 1 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1]}`
}

export function htmlToMarkdown(input: string): ToolResult {
  if (!input.trim()) return fail("Paste some HTML to convert first.")
  const { root, dropped } = parseHtml(input)
  const ctx: Ctx = { code: [] }
  let md = block(root.children, ctx)
  md = md
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(new RegExp(BR, "g"), "  ")
    .trim()
  md = restoreCode(md, ctx.code)
  if (!md) {
    return fail(
      dropped.size
        ? `Nothing to convert: the HTML only contains ${listTags([...dropped])} content, which has no Markdown equivalent.`
        : "Nothing to convert: the HTML has no text, images or links.",
    )
  }
  const visible = [...dropped].filter((t) => !["head", "meta", "link", "base", "title"].includes(t)).sort()
  return ok(md, visible.length ? `Left out ${visible.map((t) => `<${t}>`).join(", ")}: there is no Markdown equivalent.` : undefined)
}
