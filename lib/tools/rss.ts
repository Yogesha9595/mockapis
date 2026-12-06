import { decodeXmlEntities, parseXml, type XmlNode } from "./xml"
import { fail, ok, type ToolResult } from "./types"

/**
 * RSS 2.0, RSS 1.0 (RDF) and Atom 1.0 feeds → JSON Feed 1.1
 * (https://www.jsonfeed.org/version/1.1/). The feed XML is pasted or
 * uploaded; nothing is fetched. Dates become RFC 3339 in UTC.
 */

type El = Extract<XmlNode, { type: "element" }>
type Author = { name?: string; url?: string }
type Attachment = { url: string; mime_type: string; size_in_bytes?: number }
type Item = {
  id: string
  url?: string
  title?: string
  content_html?: string
  content_text?: string
  summary?: string
  image?: string
  date_published?: string
  date_modified?: string
  authors?: Author[]
  tags?: string[]
  attachments?: Attachment[]
}

const local = (name: string) => name.slice(name.indexOf(":") + 1)
const elements = (el: El) => el.children.filter((c): c is El => c.type === "element")
/** Children by qualified name (RSS), or by local name when `byLocal` (Atom, which may or may not use a prefix) */
const all = (el: El | undefined, name: string, byLocal = false) => (el ? elements(el).filter((c) => (byLocal ? local(c.name) === name : c.name === name)) : [])
const first = (el: El | undefined, name: string, byLocal = false) => all(el, name, byLocal)[0]
const attr = (el: El | undefined, name: string) => {
  const a = el?.attrs.find((x) => x.name === name)
  return a ? decodeXmlEntities(a.value) : undefined
}

function textOf(el: El | undefined): string | undefined {
  if (!el) return undefined
  let s = ""
  const walk = (n: XmlNode) => {
    if (n.type === "text") s += decodeXmlEntities(n.value)
    else if (n.type === "cdata") s += n.value
    else if (n.type === "element") n.children.forEach(walk)
  }
  el.children.forEach(walk)
  const t = s.trim()
  return t || undefined
}

/** Atom type="xhtml" content: the markup inside the wrapping <div>, written back out */
function xhtmlOf(el: El): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const write = (n: XmlNode): string => {
    if (n.type === "text") return esc(decodeXmlEntities(n.value))
    if (n.type === "cdata") return esc(n.value)
    if (n.type !== "element") return ""
    const name = local(n.name)
    const attrs = n.attrs.filter((a) => !a.name.startsWith("xmlns")).map((a) => ` ${a.name}="${esc(decodeXmlEntities(a.value)).replace(/"/g, "&quot;")}"`).join("")
    return n.selfClosing ? `<${name}${attrs} />` : `<${name}${attrs}>${n.children.map(write).join("")}</${name}>`
  }
  const div = elements(el).find((c) => local(c.name) === "div")
  return (div ? div.children : el.children).map(write).join("").trim()
}

const looksLikeHtml = (s: string) => /<\/?[a-z][a-z0-9]*(\s[^<>]*)?\/?>/i.test(s) || /&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s)

let unparsedDates = 0
function date(s: string | undefined): string | undefined {
  if (!s) return undefined
  const t = Date.parse(s)
  if (Number.isNaN(t)) {
    unparsedDates++
    return s
  }
  return new Date(t).toISOString().replace(".000Z", "Z")
}

function content(item: Item, body: string | undefined) {
  if (!body) return
  if (looksLikeHtml(body)) item.content_html = body
  else item.content_text = body
}

/** RSS <author> holds "email (Name)"; JSON Feed wants a name */
function rssAuthor(s: string | undefined): Author | undefined {
  if (!s) return undefined
  const m = /\(([^)]+)\)\s*$/.exec(s)
  return { name: m ? m[1].trim() : s }
}

const unique = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))]

function finish(item: Item, index: number): Item {
  if (!item.id) item.id = item.url ?? item.title ?? String(index + 1)
  if (!item.content_html && !item.content_text) {
    // JSON Feed requires one of them; fall back to the summary or the title
    if (item.summary) {
      content(item, item.summary)
      delete item.summary
    } else item.content_text = item.title ?? ""
  }
  return item
}

/* ---------------- RSS 2.0 and RSS 1.0 ---------------- */

function rssItem(el: El, index: number): Item {
  const guid = first(el, "guid")
  const link = textOf(first(el, "link"))
  const guidText = textOf(guid)
  const permalink = guid && attr(guid, "isPermaLink") !== "false" && /^https?:\/\//.test(guidText ?? "")
  const encoded = textOf(first(el, "content:encoded"))
  const description = textOf(first(el, "description"))
  const item: Item = {
    id: guidText ?? attr(el, "rdf:about") ?? "",
    url: link ?? (permalink ? guidText : undefined),
    title: textOf(first(el, "title")),
  }
  if (encoded) {
    item.content_html = encoded
    if (description) item.summary = description
  } else content(item, description)
  const enclosures = all(el, "enclosure").map((e) => ({ url: attr(e, "url") ?? "", type: attr(e, "type") ?? "", length: Number(attr(e, "length")) }))
  item.image = attr(first(el, "media:thumbnail"), "url") ?? enclosures.find((e) => e.type.startsWith("image/"))?.url
  item.date_published = date(textOf(first(el, "pubDate")) ?? textOf(first(el, "dc:date")))
  item.date_modified = date(textOf(first(el, "atom:updated")))
  const authors = [rssAuthor(textOf(first(el, "author"))), ...all(el, "dc:creator").map((c) => (textOf(c) ? { name: textOf(c) } : undefined))].filter((a): a is Author => !!a)
  if (authors.length) item.authors = authors
  const tags = unique([...all(el, "category"), ...all(el, "dc:subject")].map(textOf))
  if (tags.length) item.tags = tags
  const attachments = enclosures.filter((e) => e.url).map((e) => ({ url: e.url, mime_type: e.type || "application/octet-stream", ...(e.length > 0 ? { size_in_bytes: e.length } : {}) }))
  if (attachments.length) item.attachments = attachments
  return finish(item, index)
}

function rssFeed(channel: El, items: El[]) {
  const self = all(channel, "atom:link").find((l) => attr(l, "rel") === "self")
  return {
    title: textOf(first(channel, "title")) ?? "",
    home_page_url: textOf(first(channel, "link")),
    feed_url: attr(self, "href"),
    description: textOf(first(channel, "description")),
    icon: textOf(first(first(channel, "image"), "url")),
    language: textOf(first(channel, "language")) ?? textOf(first(channel, "dc:language")),
    items: items.map(rssItem),
  }
}

/* ---------------- ATOM ---------------- */

function atomText(el: El | undefined): string | undefined {
  if (!el) return undefined
  return attr(el, "type") === "xhtml" ? xhtmlOf(el) || undefined : textOf(el)
}

function atomLink(el: El, rel: string): El | undefined {
  return all(el, "link", true).find((l) => (attr(l, "rel") ?? "alternate") === rel)
}

function atomAuthors(el: El): Author[] | undefined {
  const list = all(el, "author", true)
    .map((a) => ({ name: textOf(first(a, "name", true)), url: textOf(first(a, "uri", true)) }))
    .filter((a) => a.name || a.url)
    .map((a) => (a.url ? a : { name: a.name }))
  return list.length ? list : undefined
}

function atomEntry(el: El, index: number): Item {
  const item: Item = {
    id: textOf(first(el, "id", true)) ?? "",
    url: attr(atomLink(el, "alternate"), "href"),
    title: atomText(first(el, "title", true)),
  }
  const body = first(el, "content", true)
  const summary = atomText(first(el, "summary", true))
  if (body) {
    const type = attr(body, "type") ?? "text"
    const value = atomText(body)
    if (value) {
      if (type === "html" || type === "xhtml" || type.endsWith("html")) item.content_html = value
      else item.content_text = value
    }
  }
  if (summary) item.summary = summary
  const published = textOf(first(el, "published", true))
  const updated = textOf(first(el, "updated", true))
  item.date_published = date(published ?? updated)
  if (updated && published) item.date_modified = date(updated)
  item.authors = atomAuthors(el)
  const tags = unique(all(el, "category", true).map((c) => attr(c, "term") ?? attr(c, "label")))
  if (tags.length) item.tags = tags
  const attachments = all(el, "link", true)
    .filter((l) => attr(l, "rel") === "enclosure" && attr(l, "href"))
    .map((l) => {
      const size = Number(attr(l, "length"))
      return { url: attr(l, "href")!, mime_type: attr(l, "type") ?? "application/octet-stream", ...(size > 0 ? { size_in_bytes: size } : {}) }
    })
  if (attachments.length) item.attachments = attachments
  item.image = attachments.find((a) => a.mime_type.startsWith("image/"))?.url
  return finish(item, index)
}

function atomFeed(feed: El) {
  return {
    title: atomText(first(feed, "title", true)) ?? "",
    home_page_url: attr(atomLink(feed, "alternate"), "href"),
    feed_url: attr(atomLink(feed, "self"), "href"),
    description: atomText(first(feed, "subtitle", true)),
    icon: textOf(first(feed, "logo", true)),
    favicon: textOf(first(feed, "icon", true)),
    language: attr(feed, "xml:lang"),
    authors: atomAuthors(feed),
    items: all(feed, "entry", true).map(atomEntry),
  }
}

/* ---------------- TOOL ---------------- */

export function rssToJson(input: string, indent: number | string = 2): ToolResult {
  if (!input.trim()) return fail("Paste the XML of an RSS or Atom feed first.")
  if (/^\s*(<!doctype html|<html[\s>])/i.test(input)) {
    return fail("This is an HTML page, not a feed. Find the page's RSS or Atom link (often /feed, /rss.xml or /atom.xml), open it and paste that XML instead.")
  }
  const parsed = parseXml(input)
  if (!parsed.ok) return fail(parsed.error)
  const root = parsed.nodes.find((n): n is El => n.type === "element")
  if (!root) return fail("The XML has no root element, so there is no feed to convert.")

  unparsedDates = 0
  let kind: string
  let feed: ReturnType<typeof rssFeed> | ReturnType<typeof atomFeed>
  if (root.name === "rss") {
    const channel = first(root, "channel")
    if (!channel) return fail("The <rss> element has no <channel>, so there is no feed to convert.")
    kind = `RSS ${attr(root, "version") ?? "2.0"}`
    feed = rssFeed(channel, all(channel, "item"))
  } else if (local(root.name) === "RDF") {
    const channel = first(root, "channel", true)
    if (!channel) return fail("The <rdf:RDF> document has no <channel>, so it isn't an RSS 1.0 feed.")
    kind = "RSS 1.0"
    feed = rssFeed(channel, all(root, "item", true))
  } else if (local(root.name) === "feed") {
    kind = "Atom"
    feed = atomFeed(root)
  } else {
    return fail(`This XML isn't a feed: the root element is <${root.name}>. RSS feeds start with <rss>, Atom feeds with <feed> and RSS 1.0 feeds with <rdf:RDF>.`)
  }

  const output = { version: "https://jsonfeed.org/version/1.1", ...feed }
  const n = feed.items.length
  const notes = [`Converted ${n} ${n === 1 ? "item" : "items"} from ${kind === "Atom" ? "an Atom" : `an ${kind}`} feed to JSON Feed 1.1.`]
  if (unparsedDates) notes.push(`${unparsedDates} ${unparsedDates === 1 ? "date was" : "dates were"} not recognised and kept as written.`)
  return ok(JSON.stringify(output, null, indent), notes.join(" "))
}
