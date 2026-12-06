import { test } from "node:test"
import assert from "node:assert/strict"
import { validateHtml } from "@/lib/tools/htmlValidate"

const errorOf = (html: string) => {
  const r = validateHtml(html)
  assert.equal(r.ok, false, `expected errors for ${html}`)
  return (r as { error: string }).error
}

test("html validator: a valid page with optional end tags, SVG, raw text and emoji passes", () => {
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Café ☕ 👋</title><style>p > a { color: red }</style></head>
<body>
<ul><li>One<li>Two</ul>
<p>Para one<p>Para two <img src="a.png" alt="A"> <br/>
<table><tr><th>a<th>b<tr><td>c<td>d</table>
<dl><dt>x<dd>y</dl>
<select><option>a<option>b</select>
<svg viewBox="0 0 1 1"><linearGradient id="g"><stop offset="0"/></linearGradient><path d="M0 0"/></svg>
<script>if (a < b && c > d) document.write("</div>")</script>
<my-widget></my-widget>
<a href=/x/>link</a> 1 < 2
</body>
</html>`
  const r = validateHtml(html)
  assert.ok(r.ok, r.ok ? "" : r.error)
  assert.equal(
    r.output,
    'Valid HTML: no errors found.\nChecked as: a full document titled "Café ☕ 👋"\nElements: 33 (0 headings, 1 link, 1 image, 0 forms)\nUnique ids: 1',
  )
  assert.equal(r.note, "No errors or warnings.")
})

test("html validator: a fragment skips document rules", () => {
  const r = validateHtml("<section><h2>Grüße</h2><p>Text <b>bold</b></section>")
  assert.ok(r.ok)
  assert.match(r.output, /Checked as: an HTML fragment/)
  assert.match(r.output, /Elements: 4 \(1 heading, 0 links/)
})

test("html validator: structure errors", () => {
  assert.equal(errorOf("<div><span>x</div>"), "Invalid HTML (1 error):\n- <span> opened on line 1 was not closed before </div> (line 1)")
  assert.equal(errorOf("<p>a</p>\n</section>"), "Invalid HTML (1 error):\n- Stray end tag </section>: no <section> is open here (line 2)")
  assert.match(errorOf("<p>Intro <div>x</div></p>"), /<\/p> has no open <p> to close: the <div> on line 1 ended the paragraph/)
  assert.match(errorOf("<br></br>"), /<\/br> is not allowed: <br> is a void element/)
  assert.match(errorOf("<div/>"), /<div> can't be self-closing/)
  assert.match(errorOf("<b><i>x</b></i>"), /<i> opened on line 1 was not closed before <\/b>[\s\S]*Stray end tag <\/i>/)
  assert.match(errorOf("<h1>A<h2>B</h2></h1>"), /<h2> can't be inside <h1>/)
  assert.match(errorOf("<p>a</p><!-- todo"), /comment is never closed/)
  assert.match(errorOf("<script>let a = 1"), /<script> is never closed/)
  assert.match(errorOf('<a href="x'), /The <a tag is never closed with >/)
})

test("html validator: nesting, attributes and elements", () => {
  assert.match(errorOf("<span><div>x</div></span>"), /<div> is not allowed inside <span>/)
  assert.match(errorOf("<ul><div>x</div></ul>"), /<div> is not allowed directly inside <ul>/)
  assert.match(errorOf("<li>x</li>"), /<li> must be inside <ul>, <ol> or <menu>/)
  assert.match(errorOf('<a href="#"><a href="#">x</a></a>'), /<a> can't be inside <a>/)
  assert.match(errorOf("<form><form></form></form>"), /<form> can't be inside another <form>/)
  assert.match(errorOf('<div class="a" class="b"></div>'), /The attribute "class" appears twice in <div>/)
  assert.match(errorOf('<a href="x"class="y">z</a>'), /Add a space before the attribute "class" in <a>/)
  assert.match(errorOf('<p id="ü"></p>\n<p id="ü"></p>'), /The id "ü" is already used on line 1/)
  assert.match(errorOf('<p id="a b"></p>'), /contains a space/)
  assert.match(errorOf('<img alt="x">'), /<img> needs a src attribute/)
  assert.match(errorOf('<img src="x.png">'), /<img> needs an alt attribute/)
  assert.ok(validateHtml('<img src="x.png" alt="">').ok, "an empty alt marks a decorative image")
  assert.match(errorOf("<center>old</center>"), /<center> is obsolete in HTML: use CSS text-align/)
  assert.match(errorOf("<dvi>x</dvi>"), /<dvi> is not an HTML element/)
  assert.match(errorOf("<?xml version=\"1.0\"?><p>x</p>"), /Processing instructions/)
})

test("html validator: document checks and warnings", () => {
  const e = errorOf("<html><head><title> </title></head><body></body></html>")
  assert.match(e, /no <!DOCTYPE html>/)
  assert.match(e, /<title> is empty/)
  assert.match(e, /Warnings \(2\):\n- Add a lang attribute/)
  const legacy = validateHtml('<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN" "x"><html lang="en"><head><meta charset="utf-8"><title>T</title></head><body></body></html>')
  assert.ok(legacy.ok)
  assert.match(legacy.output, /Warnings \(1\):\n- This is an old HTML 4 or XHTML doctype/)
  assert.equal(legacy.note, "No errors, 1 warning.")
  assert.match(errorOf("<p>x</p><!DOCTYPE html>"), /The doctype must come first/)
  assert.match(errorOf("<!doctype html><title>a</title><title>b</title>"), /2 <title> elements/)
})

test("html validator: errors are sorted by line and capped at 20", () => {
  const many = Array.from({ length: 30 }, (_, k) => `<img src="${k}.png">`).join("\n")
  const e = errorOf(many)
  assert.match(e, /^Invalid HTML \(more than 20 errors\):/)
  assert.equal(e.split("\n").filter((l) => l.startsWith("- <img>")).length, 20)
  assert.match(e, /\(line 1\)[\s\S]*\(line 20\)\n- …and more/)
})

test("html validator: empty input", () => {
  assert.deepEqual(validateHtml(" \n"), { ok: false, error: "Paste the HTML you want to validate first." })
})
