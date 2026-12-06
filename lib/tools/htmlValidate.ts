import { fail, ok, type ToolResult } from "./types"

/**
 * HTML validator: a single pass over the markup that follows the HTML parsing
 * rules browsers use (void elements, raw-text elements, optional end tags and
 * the tags that close an open <p>, <li>, <td> … implicitly), and reports what
 * the HTML Living Standard calls an error: unclosed and stray tags, invalid
 * nesting, duplicate attributes and ids, missing required attributes, obsolete
 * and unknown elements, and a missing doctype or <title> in a full document.
 *
 * It is a syntax and structure check, not the full W3C (Nu) conformance checker:
 * attribute values, ARIA rules and most per-element content models are not checked.
 */

const MAX_ERRORS = 20

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])
const RAW_TEXT = new Set(["script", "style", "textarea", "title"])
/** Elements whose end tag may be left out */
const OPTIONAL_END = new Set(["html", "head", "body", "p", "li", "dt", "dd", "option", "optgroup", "tr", "td", "th", "thead", "tbody", "tfoot", "colgroup", "caption", "rb", "rt", "rtc", "rp"])
/** Start tags that close an open <p> */
const CLOSES_P = new Set([
  "address", "article", "aside", "blockquote", "details", "dialog", "div", "dl", "fieldset", "figcaption", "figure", "footer", "form",
  "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup", "hr", "main", "menu", "nav", "ol", "p", "pre", "search", "section", "table", "ul",
])
/** The <p>-closing search stops at these */
const P_SCOPE = new Set(["button", "table", "td", "th", "caption", "template", "html", "marquee", "object", "applet", "svg", "math"])
const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"])
/** Elements that may contain only phrasing (inline) content */
const PHRASING_ONLY = new Set([
  "span", "b", "i", "em", "strong", "small", "code", "label", "abbr", "cite", "q", "s", "u", "sub", "sup", "mark", "kbd", "samp", "var",
  "time", "dfn", "bdi", "bdo", "data", "output", "button", "h1", "h2", "h3", "h4", "h5", "h6",
])
const OBSOLETE: Record<string, string> = {
  acronym: "use <abbr>",
  applet: "use <object> or <embed>",
  basefont: "use CSS",
  big: "use CSS font-size",
  blink: "use CSS animations",
  center: "use CSS text-align or margin: auto",
  dir: "use <ul>",
  font: "use CSS",
  frame: "use <iframe> or CSS layout",
  frameset: "use <iframe> or CSS layout",
  isindex: "use a <form> with an <input>",
  listing: "use <pre> with escaped text",
  marquee: "use CSS animations",
  nobr: "use CSS white-space: nowrap",
  noembed: "use <object> fallback content",
  noframes: "remove it along with the frames",
  param: "pass the values on <object> data or attributes",
  plaintext: "use <pre> with escaped text",
  spacer: "use CSS margin or padding",
  strike: "use <s> or <del>",
  tt: "use <code> or <kbd>",
  xmp: "use <pre> with escaped text",
}
const KNOWN = new Set([
  ...VOID, ...RAW_TEXT, ...OPTIONAL_END, ...CLOSES_P, ...PHRASING_ONLY,
  "a", "audio", "canvas", "datalist", "del", "iframe", "ins", "legend", "summary", "map", "math", "meter", "noscript", "object", "picture", "progress",
  "ruby", "select", "selectedcontent", "slot", "svg", "template", "video",
])

type Open = { name: string; at: number; foreign: boolean }
type Issue = { at: number; message: string }

export function validateHtml(input: string): ToolResult {
  if (!input.trim()) return fail("Paste the HTML you want to validate first.")

  const errors: Issue[] = []
  const warnings: Issue[] = []
  const error = (message: string, at: number) => errors.push({ at, message })

  const stack: Open[] = []
  const ids = new Map<string, number>()
  let closedP: { by: string; at: number } | null = null
  let doctype: { at: number; legacy: boolean } | null = null
  let firstTag = -1
  let elements = 0
  const counts = { headings: 0, links: 0, images: 0, forms: 0 }
  const titles: { at: number; text: string }[] = []
  const seen = new Map<string, { at: number; attrs: Map<string, string> }>()

  const current = () => stack[stack.length - 1]
  const inForeign = () => stack.some((e) => e.name === "svg" || e.name === "math")
  const show = (name: string) => `<${name}>`
  /** Close element `idx` and everything opened inside it, reporting those that needed an end tag */
  const closeAt = (idx: number, reason: string, at: number) => {
    while (stack.length > idx + 1) {
      const e = stack.pop()!
      if (!OPTIONAL_END.has(e.name) && !e.foreign) error(`${show(e.name)} opened on line ${lineOf(e.at)} was not closed before ${reason}`, at)
    }
    stack.pop()
  }
  const lineStarts = [0]
  for (let k = 0; k < input.length; k++) if (input.charCodeAt(k) === 10) lineStarts.push(k + 1)
  function lineOf(at: number): number {
    let lo = 0
    let hi = lineStarts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (lineStarts[mid] <= at) lo = mid
      else hi = mid - 1
    }
    return lo + 1
  }
  /** Index of the nearest open element named `name`, searching down to a boundary */
  const findOpen = (name: string, boundary?: Set<string>) => {
    for (let k = stack.length - 1; k >= 0; k--) {
      if (stack[k].name.toLowerCase() === name) return k
      if (boundary?.has(stack[k].name)) return -1
    }
    return -1
  }

  let i = input.charCodeAt(0) === 0xfeff ? 1 : 0
  while (i < input.length) {
    const lt = input.indexOf("<", i)
    if (lt === -1) break
    i = lt
    const next = input[i + 1] ?? ""

    if (input.startsWith("<!--", i)) {
      const e = input.indexOf("-->", i + 4)
      if (e === -1) {
        error("This comment is never closed with -->, so everything after it is hidden", i)
        break
      }
      i = e + 3
      continue
    }

    if (input.startsWith("<!", i)) {
      const e = input.indexOf(">", i)
      const body = input.slice(i + 2, e === -1 ? input.length : e)
      if (/^doctype/i.test(body)) {
        if (doctype || firstTag !== -1) error("The doctype must come first, before any element, and only once", i)
        doctype = { at: i, legacy: !/^doctype\s+html\s*$/i.test(body) }
      } else if (!/^\[CDATA\[/.test(body) || !inForeign()) {
        error(`"<!${body.slice(0, 12)}" is not valid HTML; comments are written <!-- … -->`, i)
      }
      i = e === -1 ? input.length : e + 1
      continue
    }

    if (next === "?") {
      const e = input.indexOf(">", i)
      error("Processing instructions such as <?xml … ?> are not part of HTML; remove it", i)
      i = e === -1 ? input.length : e + 1
      continue
    }

    /* ---------------- end tag ---------------- */
    if (next === "/") {
      const m = /^<\/([A-Za-z][^\s/>]*)\s*>?/.exec(input.slice(i, i + 200))
      if (!m) {
        i++
        continue
      }
      const e = input.indexOf(">", i)
      if (e === -1) {
        error(`The end tag </${m[1]} is never closed with >`, i)
        break
      }
      const name = m[1].toLowerCase()
      i = e + 1
      if (VOID.has(name)) {
        error(`</${name}> is not allowed: ${show(name)} is a void element and has no end tag`, lt)
        continue
      }
      const idx = findOpen(name)
      if (idx === -1) {
        if (name === "p" && closedP) {
          error(`</p> has no open <p> to close: the <${closedP.by}> on line ${lineOf(closedP.at)} ended the paragraph automatically, because a <p> can't contain it`, lt)
        } else if (!(name === "html" || name === "body" || name === "head") || !seen.has(name)) {
          error(`Stray end tag </${name}>: no ${show(name)} is open here`, lt)
        }
        continue
      }
      closeAt(idx, `</${name}>`, lt)
      continue
    }

    /* ---------------- start tag ---------------- */
    if (!/[A-Za-z]/.test(next)) {
      i++ // a "<" in text, such as "a < b"
      continue
    }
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
    const rawName = /^[^\s/>]+/.exec(input.slice(i + 1, i + 200))![0]
    if (j >= input.length) {
      error(`The <${rawName} tag is never closed with >`, i)
      break
    }
    const foreign = inForeign()
    const name = foreign ? rawName : rawName.toLowerCase()
    const lname = rawName.toLowerCase()
    let body = input.slice(i + 1 + rawName.length, j)
    const selfClosing = /\/\s*$/.test(body) && !/=\s*[^"'\s]*\/\s*$/.test(body.replace(/=\s*("[^"]*"|'[^']*')/g, '=""'))
    if (selfClosing) body = body.replace(/\/\s*$/, "")
    const tagAt = i
    i = j + 1
    if (firstTag === -1) firstTag = tagAt
    elements++

    // attributes
    const attrs = new Map<string, string>()
    const re = /(\s*)([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/y
    let pos = 0
    let first = true
    for (;;) {
      while (body[pos] === "/" ) pos++
      re.lastIndex = pos
      const m = re.exec(body)
      if (!m || m[0] === "") break
      if (!m[1] && !first) error(`Add a space before the attribute "${m[2]}" in ${show(name)}`, tagAt)
      const attr = m[2].toLowerCase()
      const value = m[3] ?? m[4] ?? m[5] ?? ""
      if (attrs.has(attr)) error(`The attribute "${attr}" appears twice in ${show(name)}; browsers keep only the first one`, tagAt)
      else attrs.set(attr, value)
      pos = re.lastIndex
      first = false
    }
    if (!seen.has(lname)) seen.set(lname, { at: tagAt, attrs })

    if (attrs.has("id")) {
      const id = attrs.get("id")!
      if (id === "") error(`The id attribute of ${show(name)} is empty`, tagAt)
      else if (/\s/.test(id)) error(`The id "${id}" contains a space, which ids can't have`, tagAt)
      else if (ids.has(id)) error(`The id "${id}" is already used on line ${lineOf(ids.get(id)!)}; every id must be unique`, tagAt)
      else ids.set(id, tagAt)
    }

    if (!foreign) {
      // implied end tags, as a browser applies them
      if (CLOSES_P.has(lname)) {
        const p = findOpen("p", P_SCOPE)
        if (p !== -1) {
          closedP = { by: lname, at: tagAt }
          closeAt(p, show(lname), tagAt)
        }
      }
      if (lname === "li") {
        const li = findOpen("li", new Set(["ul", "ol", "menu"]))
        if (li !== -1) closeAt(li, "<li>", tagAt)
      } else if (lname === "dt" || lname === "dd") {
        for (const n of ["dt", "dd"]) {
          const k = findOpen(n, new Set(["dl"]))
          if (k !== -1) closeAt(k, show(lname), tagAt)
        }
      } else if (lname === "option" || lname === "optgroup") {
        if (current()?.name === "option") stack.pop()
        if (lname === "optgroup" && current()?.name === "optgroup") stack.pop()
      } else if (lname === "tr" || lname === "td" || lname === "th" || lname === "thead" || lname === "tbody" || lname === "tfoot") {
        const closes = lname === "td" || lname === "th" ? ["td", "th"] : lname === "tr" ? ["td", "th", "tr"] : ["td", "th", "tr", "thead", "tbody", "tfoot"]
        for (;;) {
          const top = current()
          if (!top || !closes.includes(top.name)) break
          stack.pop()
        }
      } else if (HEADINGS.has(lname) && current() && HEADINGS.has(current().name)) {
        error(`${show(lname)} can't be inside ${show(current().name)}; close the ${show(current().name)} first`, tagAt)
        stack.pop()
      }

      // where the element is
      const parent = current()
      if (OBSOLETE[lname]) error(`${show(lname)} is obsolete in HTML: ${OBSOLETE[lname]} instead`, tagAt)
      else if (!KNOWN.has(lname) && !lname.includes("-")) error(`${show(lname)} is not an HTML element; check the spelling, or give custom elements a hyphen, as in <my-${lname}>`, tagAt)
      if (parent && (parent.name === "ul" || parent.name === "ol" || parent.name === "menu") && !["li", "script", "template"].includes(lname)) {
        error(`${show(lname)} is not allowed directly inside ${show(parent.name)}; only <li> elements can be its children`, tagAt)
      } else if (lname === "li" && findOpen("ul") === -1 && findOpen("ol") === -1 && findOpen("menu") === -1) {
        error("<li> must be inside <ul>, <ol> or <menu>", tagAt)
      } else if (parent && PHRASING_ONLY.has(parent.name) && CLOSES_P.has(lname)) {
        error(`${show(lname)} is not allowed inside ${show(parent.name)}, which can only contain text and inline elements`, tagAt)
      }
      if (lname === "a" || lname === "button") {
        const outer = [...stack].reverse().find((e) => e.name === "a" || e.name === "button")
        if (outer) error(`${show(lname)} can't be inside ${show(outer.name)}: links and buttons can't contain other links or buttons`, tagAt)
      }
      if (lname === "form" && findOpen("form") !== -1) error("<form> can't be inside another <form>; browsers ignore the inner form tag", tagAt)

      // required attributes
      if (lname === "img") {
        if (!attrs.has("src")) error("<img> needs a src attribute", tagAt)
        if (!attrs.has("alt")) error('<img> needs an alt attribute that describes the image, or alt="" if it is decorative', tagAt)
      }

      if (HEADINGS.has(lname)) counts.headings++
      if (lname === "a" && attrs.has("href")) counts.links++
      if (lname === "img") counts.images++
      if (lname === "form") counts.forms++
    }

    // push, skip raw text
    const isVoid = !foreign && VOID.has(lname)
    if (selfClosing && !foreign && !isVoid) {
      error(`${show(lname)} can't be self-closing: HTML ignores the "/>", so the element stays open. Write <${lname}></${lname}>`, tagAt)
    }
    if (isVoid || (selfClosing && foreign)) continue
    if (!foreign && RAW_TEXT.has(lname)) {
      const close = new RegExp(`</${lname}[\\s/>]`, "i")
      const rest = input.slice(i)
      const m = close.exec(rest)
      if (!m) {
        error(`${show(lname)} is never closed, so the rest of the file is treated as its content`, tagAt)
        break
      }
      if (lname === "title") titles.push({ at: tagAt, text: rest.slice(0, m.index).trim() })
      const e = input.indexOf(">", i + m.index)
      i = e + 1
      continue
    }
    stack.push({ name, at: tagAt, foreign: foreign && name !== "svg" && name !== "math" })
  }

  for (const e of stack) {
    if (!OPTIONAL_END.has(e.name) && !e.foreign) error(`${show(e.name)} is never closed`, e.at)
  }

  /* ---------------- document-level checks ---------------- */
  const fullDocument = doctype !== null || seen.has("html") || seen.has("head") || seen.has("body")
  if (fullDocument) {
    if (!doctype) error("The document has no <!DOCTYPE html>, so browsers render it in quirks mode; add it as the first line", 0)
    else if (doctype.legacy) warnings.push({ at: doctype.at, message: "This is an old HTML 4 or XHTML doctype; <!DOCTYPE html> is all HTML5 needs" })
    if (titles.length === 0) error("The document has no <title>; every page needs one inside <head>", seen.get("head")?.at ?? 0)
    else if (titles.length > 1) error(`The document has ${titles.length} <title> elements; keep exactly one`, titles[1].at)
    else if (!titles[0].text) error("<title> is empty; give the page a title", titles[0].at)
    const html = seen.get("html")
    if (!html?.attrs.get("lang")) warnings.push({ at: html?.at ?? 0, message: 'Add a lang attribute to <html>, such as lang="en", for screen readers and translation tools' })
    const charset = /<meta\s[^>]*charset\s*=/i.test(input)
    if (!charset) warnings.push({ at: seen.get("head")?.at ?? 0, message: 'Add <meta charset="utf-8"> at the start of <head>, so the text encoding never has to be guessed' })
  }

  const format = (list: Issue[]) =>
    list
      .sort((a, b) => a.at - b.at)
      .slice(0, MAX_ERRORS)
      .map((e) => `- ${e.message} (line ${lineOf(e.at)})`)
  const warningBlock = warnings.length ? `\nWarnings (${warnings.length}):\n${format(warnings).join("\n")}` : ""

  if (errors.length) {
    const more = errors.length > MAX_ERRORS ? "\n- …and more; fix these and validate again" : ""
    const count = errors.length > MAX_ERRORS ? `more than ${MAX_ERRORS} errors` : `${errors.length} ${errors.length === 1 ? "error" : "errors"}`
    return fail(`Invalid HTML (${count}):\n${format(errors).join("\n")}${more}${warningBlock}`)
  }

  const title = titles[0]?.text.replace(/\s+/g, " ")
  const lines = [
    "Valid HTML: no errors found.",
    fullDocument
      ? `Checked as: a full document${title ? ` titled "${title}"` : ""}`
      : "Checked as: an HTML fragment (no doctype or <html>, so document-level rules were skipped)",
    `Elements: ${elements.toLocaleString("en-US")} (${counts.headings} ${counts.headings === 1 ? "heading" : "headings"}, ${counts.links} ${counts.links === 1 ? "link" : "links"}, ${counts.images} ${counts.images === 1 ? "image" : "images"}, ${counts.forms} ${counts.forms === 1 ? "form" : "forms"})`,
    `Unique ids: ${ids.size}`,
  ]
  return ok(lines.join("\n") + warningBlock, warnings.length ? `No errors, ${warnings.length} ${warnings.length === 1 ? "warning" : "warnings"}.` : "No errors or warnings.")
}
