import { test } from "node:test"
import assert from "node:assert/strict"
import { rssToJson } from "@/lib/tools/rss"
import { toolDefinitions } from "@/lib/tools/engine"

const feed = (xml: string) => {
  const r = rssToJson(xml)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return { json: JSON.parse(r.output), note: r.note }
}
const err = (xml: string) => {
  const r = rssToJson(xml)
  return r.ok ? "ok" : r.error
}

test("rss to json: RSS 2.0 with namespaces, CDATA, enclosures and dates", () => {
  const { json, note } = feed(toolDefinitions["rss-to-json"].sample)
  assert.equal(note, "Converted 2 items from an RSS 2.0 feed to JSON Feed 1.1.")
  assert.deepEqual(json, {
    version: "https://jsonfeed.org/version/1.1",
    title: "Example Dev Blog",
    home_page_url: "https://blog.example.com/",
    description: "Notes on web development",
    language: "en",
    items: [
      {
        id: "https://blog.example.com/parsing-json",
        url: "https://blog.example.com/parsing-json",
        title: "Parsing JSON safely",
        content_html: "<p>Always wrap <code>JSON.parse</code> in try/catch.</p>",
        summary: "Why JSON.parse needs a try/catch.",
        date_published: "2026-11-30T07:00:00Z",
        authors: [{ name: "Zoë O'Brien" }],
        tags: ["JSON"],
      },
      {
        id: "episode-12",
        title: "Episode 12: Regular expressions",
        content_text: "Lookaheads and named groups, explained.",
        date_published: "2026-11-27T16:30:00Z",
        attachments: [{ url: "https://cdn.example.com/ep12.mp3", mime_type: "audio/mpeg", size_in_bytes: 24986239 }],
      },
    ],
  })
})

test("rss to json: escaped HTML, author emails, permalink guids and unknown dates", () => {
  const { json, note } = feed(`<rss version="2.0"><channel><title>T &amp; Co</title>
    <item><guid>https://x.test/a</guid><description>&lt;p&gt;Hi 👋&lt;/p&gt;</description><author>kai@x.test (Kai Tanaka)</author><pubDate>last week</pubDate><category>a</category><category>a</category></item>
    <item><title>Only a title</title></item>
  </channel></rss>`)
  assert.equal(json.title, "T & Co")
  assert.deepEqual(json.items[0], { id: "https://x.test/a", url: "https://x.test/a", content_html: "<p>Hi 👋</p>", date_published: "last week", authors: [{ name: "Kai Tanaka" }], tags: ["a"] })
  assert.deepEqual(json.items[1], { id: "Only a title", title: "Only a title", content_text: "Only a title" })
  assert.equal(note, "Converted 2 items from an RSS 2.0 feed to JSON Feed 1.1. 1 date was not recognised and kept as written.")
})

test("rss to json: Atom with xhtml content, authors and links", () => {
  const { json, note } = feed(`<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
  <title>Changelog</title>
  <link href="https://example.com/"/>
  <link rel="self" href="https://example.com/atom.xml"/>
  <author><name>Ada Lovelace</name><uri>https://example.com/ada</uri></author>
  <entry>
    <title type="html">Version &lt;b&gt;2.4&lt;/b&gt;</title>
    <link rel="alternate" href="https://example.com/v2.4"/>
    <link rel="enclosure" href="https://example.com/shot.png" type="image/png" length="1024"/>
    <id>tag:example.com,2026:v2.4</id>
    <published>2026-11-28T12:00:00-05:00</published>
    <updated>2026-12-01T09:30:00Z</updated>
    <category term="release"/>
    <summary>Faster builds.</summary>
    <content type="xhtml"><div xmlns="http://www.w3.org/1999/xhtml"><p>Builds are <b>2×</b> faster &amp; smaller.<br/></p></div></content>
  </entry>
</feed>`)
  assert.equal(note, "Converted 1 item from an Atom feed to JSON Feed 1.1.")
  assert.equal(json.home_page_url, "https://example.com/")
  assert.equal(json.feed_url, "https://example.com/atom.xml")
  assert.equal(json.language, "en")
  assert.deepEqual(json.authors, [{ name: "Ada Lovelace", url: "https://example.com/ada" }])
  assert.deepEqual(json.items[0], {
    id: "tag:example.com,2026:v2.4",
    url: "https://example.com/v2.4",
    title: "Version <b>2.4</b>",
    content_html: "<p>Builds are <b>2×</b> faster &amp; smaller.<br /></p>",
    summary: "Faster builds.",
    date_published: "2026-11-28T17:00:00Z",
    date_modified: "2026-12-01T09:30:00Z",
    tags: ["release"],
    attachments: [{ url: "https://example.com/shot.png", mime_type: "image/png", size_in_bytes: 1024 }],
    image: "https://example.com/shot.png",
  })
})

test("rss to json: RSS 1.0 (RDF)", () => {
  const { json } = feed(`<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel rdf:about="https://example.org/"><title>Old feed</title><link>https://example.org/</link><description>RDF</description></channel>
  <item rdf:about="https://example.org/a"><title>A</title><link>https://example.org/a</link><dc:date>2026-01-02</dc:date><dc:creator>Zoë</dc:creator></item>
</rdf:RDF>`)
  assert.deepEqual(json.items, [{ id: "https://example.org/a", url: "https://example.org/a", title: "A", date_published: "2026-01-02T00:00:00Z", authors: [{ name: "Zoë" }], content_text: "A" }])
})

test("rss to json: errors for empty input, HTML pages and other XML", () => {
  assert.equal(err(" "), "Paste the XML of an RSS or Atom feed first.")
  assert.equal(err("<!DOCTYPE html><html><body></body></html>"), "This is an HTML page, not a feed. Find the page's RSS or Atom link (often /feed, /rss.xml or /atom.xml), open it and paste that XML instead.")
  assert.equal(err("<rss version='2.0'></rss>"), "The <rss> element has no <channel>, so there is no feed to convert.")
  assert.equal(err("<rdf:RDF xmlns:rdf='x'></rdf:RDF>"), "The <rdf:RDF> document has no <channel>, so it isn't an RSS 1.0 feed.")
  assert.equal(err("<note><to>x</to></note>"), "This XML isn't a feed: the root element is <note>. RSS feeds start with <rss>, Atom feeds with <feed> and RSS 1.0 feeds with <rdf:RDF>.")
  assert.equal(err("<rss><channel><title>x</title>"), "<channel> opened on line 1 is never closed.")
})
