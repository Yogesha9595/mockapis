import { test } from "node:test"
import assert from "node:assert/strict"
import { htmlToMarkdown } from "@/lib/tools/htmlToMarkdown"
import type { ToolResult } from "@/lib/tools/types"

const md = (html: string) => {
  const r: ToolResult = htmlToMarkdown(html)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const err = (html: string) => {
  const r = htmlToMarkdown(html)
  assert.ok(!r.ok, "expected an error")
  return r.error
}

test("html to markdown: headings, emphasis, links, images", () => {
  assert.equal(md("<h1>Title</h1><h3>Sub <em>part</em></h3>"), "# Title\n\n### Sub *part*")
  assert.equal(md('<p>A <b>bold</b>, <i>italic</i> and <del>old</del> <a href="https://x.dev/a b" title="T">link</a>.</p>'), 'A **bold**, *italic* and ~~old~~ [link](https://x.dev/a%20b "T").')
  assert.equal(md('<a href="https://x.dev">https://x.dev</a> <a href="javascript:go()">js</a> <img src="i.png" alt="An [icon]">'), "<https://x.dev> js ![An \\[icon\\]](i.png)")
  assert.equal(md("<p>a <b> spaced </b>word</p>"), "a **spaced** word")
})

test("html to markdown: lists, nesting, tasks and start numbers", () => {
  assert.equal(md("<ul><li>one<ul><li>inner</li></ul></li><li>two</ul>"), "- one\n  - inner\n- two")
  assert.equal(md('<ol start="3"><li>c</li><li>d</li></ol>'), "3. c\n4. d")
  assert.equal(md('<ul><li><input type="checkbox" checked> done</li><li><input type="checkbox"> todo</li></ul>'), "- [x] done\n- [ ] todo")
  assert.equal(md("<ol><li><p>a</p></li><li><p>b</p><pre><code>x\n  y</code></pre></li></ol>"), "1. a\n\n2. b\n\n   ```\n   x\n     y\n   ```")
})

test("html to markdown: code, quotes, tables and rules", () => {
  assert.equal(md('<pre><code class="language-js">let a = 1\n\nlet b = 2\n</code></pre>'), "```js\nlet a = 1\n\nlet b = 2\n```")
  assert.equal(md("<pre>```\nfence\n```</pre>"), "````\n```\nfence\n```\n````")
  assert.equal(md("<p>use <code>a`b</code></p>"), "use ``a`b``")
  assert.equal(md("<blockquote><p>One</p><p>Two</p></blockquote><hr>"), "> One\n>\n> Two\n\n---")
  assert.equal(
    md('<table><tr><th>Item</th><th align="right">Price</th></tr><tr><td>Café ☕</td><td>3.50</td></tr><tr><td>A|B</td></tr></table>'),
    "| Item | Price |\n| --- | ---: |\n| Café ☕ | 3.50 |\n| A\\|B |  |",
  )
})

test("html to markdown: escaping, entities, line breaks and emoji", () => {
  assert.equal(md("<p>5 &lt; 6 &amp; *stars* _under_ [x]</p>"), "5 \\< 6 & \\*stars\\* \\_under\\_ \\[x\\]")
  assert.equal(md("<p>1. not a list</p><p># not a heading</p><p>- nor this</p>"), "1\\. not a list\n\n\\# not a heading\n\n\\- nor this")
  assert.equal(md("<p>one<br>two<br></p>"), "one  \ntwo")
  assert.equal(md("<p>🚀 Grüße&nbsp;мир &#x1F600;</p>"), "🚀 Grüße мир 😀")
})

test("html to markdown: forgiving parsing of whole documents", () => {
  const r = htmlToMarkdown("<!DOCTYPE html><html><head><title>T</title><style>p{}</style></head><body><script>x()</script><p>One<p>Two<div>Three</div><!-- c --></body></html>")
  assert.deepEqual(r, { ok: true, output: "One\n\nTwo\n\nThree", note: "Left out <script>, <style>: there is no Markdown equivalent." })
  assert.equal(md("plain text"), "plain text")
  assert.equal(md("<p>a < b</p>"), "a \\< b")
})

test("html to markdown: invalid input", () => {
  assert.equal(err("   "), "Paste some HTML to convert first.")
  assert.equal(err("<script>x()</script><style>a{}</style>"), "Nothing to convert: the HTML only contains script and style content, which has no Markdown equivalent.")
  assert.equal(err("<p> </p><br>"), "Nothing to convert: the HTML has no text, images or links.")
})
