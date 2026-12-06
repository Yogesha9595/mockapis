import { test } from "node:test"
import assert from "node:assert/strict"
import {
  csharpEscape, csharpUnescape, csharpVerbatim, csvEscape, csvUnescape, javaEscape, javaUnescape, xmlEscape, xmlUnescape,
} from "@/lib/tools/langEscape"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: ToolResult) => {
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const SAMPLES = ['Tom & "Jerry" <it\'s>', "Grüße 👋 naïve café", "line1\nline2\ttab\r\nCRLF", "C:\\path\\to\\file", "€ 😀 東京", '""', "a,b;c"]

test("xml escape: five entities, Unicode kept, round trip", () => {
  assert.deepEqual(xmlEscape(`<a b="1" c='2'>Fish & chips 🐟</a>`), {
    ok: true,
    output: "&lt;a b=&quot;1&quot; c=&apos;2&apos;&gt;Fish &amp; chips 🐟&lt;/a&gt;",
    note: "Replaced 9 characters with XML entities.",
  })
  assert.equal(xmlEscape("plain ü").ok && (xmlEscape("plain ü") as { note: string }).note, "Nothing needed escaping: the text has no & < > \" or '.")
  for (const s of SAMPLES) assert.equal(out(xmlUnescape(out(xmlEscape(s)))), s)
})

test("xml unescape: numeric references, unknown entities and forbidden characters", () => {
  assert.equal(out(xmlUnescape("&#65;&#x42;&#x1F600; &amp;amp; & alone")), "AB😀 &amp; & alone")
  assert.deepEqual(xmlUnescape("x\n&copy;"), { ok: false, error: "&copy; is not defined in XML, which only has &amp; &lt; &gt; &quot; &apos; and numeric references such as &#160; (line 2, column 1)." })
  assert.deepEqual(xmlUnescape("&#1;"), { ok: false, error: "&#1; is not a character XML allows (line 1, column 1)." })
  assert.equal(xmlUnescape("&#xD800;").ok, false)
  assert.equal(xmlUnescape("&#x110000;").ok, false)
  assert.deepEqual(xmlEscape("ok\u0000"), { ok: false, error: "U+0000 is a control character that XML 1.0 does not allow, even escaped (line 1, column 3). Remove it or encode the value as Base64." })
  assert.deepEqual(xmlEscape(""), { ok: false, error: "Enter the text to escape for XML first." })
  assert.deepEqual(xmlUnescape(""), { ok: false, error: "Enter XML-escaped text first." })
})

test("csv field: quoting rules per delimiter, round trip and errors", () => {
  assert.deepEqual(csvEscape("plain value"), { ok: true, output: "plain value", note: "No quoting needed: the value has no delimiter, quote, line break or edge spaces." })
  assert.equal(out(csvEscape("a,b")), '"a,b"')
  assert.equal(out(csvEscape("a,b", ";")), "a,b")
  assert.equal(out(csvEscape("a;b", ";")), '"a;b"')
  assert.equal(out(csvEscape("a\tb", "\t")), '"a\tb"')
  assert.equal(out(csvEscape(" lead")), '" lead"')
  assert.deepEqual(csvEscape('say "hi" 👋'), { ok: true, output: '"say ""hi"" 👋"', note: "Wrapped in double quotes and doubled 2 quotes." })
  for (const s of SAMPLES) assert.equal(out(csvUnescape(out(csvEscape(s)))), s)
  assert.deepEqual(csvUnescape("not quoted"), { ok: true, output: "not quoted", note: "The field isn't quoted, so its value is the text as written." })
  assert.equal(out(csvUnescape('  "padded"  ')), "padded")
  assert.deepEqual(csvUnescape('"a"b"'), { ok: false, error: 'A quote inside a quoted CSV field must be doubled (""); this one ends the field early (line 1, column 3).' })
  assert.deepEqual(csvUnescape('"'), { ok: false, error: "The field starts with a double quote but has no closing quote at the end." })
  assert.deepEqual(csvUnescape('ab"c'), { ok: false, error: "A quote inside an unquoted CSV field is not allowed; quote the whole field and double the quote (line 1, column 3)." })
  assert.deepEqual(csvEscape(""), { ok: false, error: "Enter the value to escape for a CSV field first." })
})

test("java: escapes, ASCII mode with surrogate pairs, round trip", () => {
  assert.deepEqual(javaEscape('He said "hi"\n\\ \u0001'), { ok: true, output: 'He said \\"hi\\"\\n\\\\ \\u0001', note: "Escaped for a Java string literal." })
  assert.equal(out(javaEscape("é😀", true)), "\\u00E9\\uD83D\\uDE00")
  assert.equal(out(javaEscape("é😀")), "é😀")
  for (const s of SAMPLES) {
    assert.equal(out(javaUnescape(out(javaEscape(s)))), s)
    assert.equal(out(javaUnescape(out(javaEscape(s, true)))), s)
  }
})

test("java unescape: octal, \\s, multiple u, continuations and errors", () => {
  assert.equal(out(javaUnescape("\\101\\7\\377\\60x")), "A\x07\xff0x")
  assert.equal(out(javaUnescape("a\\sb\\uuu0041\\'")), "a bA'")
  assert.equal(out(javaUnescape("one \\\ntwo")), "one two")
  assert.deepEqual(javaUnescape("a\\qb"), { ok: false, error: '"\\q" is not a Java escape sequence; javac rejects it with "illegal escape character" (line 1, column 2).' })
  assert.deepEqual(javaUnescape("x\\u12"), { ok: false, error: "\\u in Java must be followed by exactly 4 hex digits, as in \\u00E9 (line 1, column 2)." })
  assert.deepEqual(javaUnescape("end\\"), { ok: false, error: "The text ends with a lone backslash; a literal backslash in Java is \\\\ (line 1, column 4)." })
  assert.deepEqual(javaEscape(""), { ok: false, error: "Enter the text to put inside a Java string first." })
  assert.deepEqual(javaUnescape(""), { ok: false, error: "Enter an escaped Java string first." })
})

test("c#: regular and verbatim escaping, round trip", () => {
  assert.deepEqual(csharpEscape('C:\\x "q"\0\x07\v\u2028'), { ok: true, output: 'C:\\\\x \\"q\\"\\0\\a\\v\\u2028', note: 'Escaped for a regular C# string literal ("…").' })
  assert.deepEqual(csharpVerbatim('C:\\a "b"'), { ok: true, output: 'C:\\a ""b""', note: 'Ready for @"…": doubled 2 quotes; backslashes and line breaks are kept literally.' })
  assert.equal(out(csharpEscape("naïve 😀")), "naïve 😀")
  for (const s of SAMPLES) assert.equal(out(csharpUnescape(out(csharpEscape(s)))), s)
})

test("c# unescape: \\x, \\u, \\U, \\e and errors", () => {
  assert.equal(out(csharpUnescape("\\x41\\x00e9\\u00e9\\U0001F600\\e")), "A\u00e9\u00e9😀\x1b")
  assert.equal(out(csharpUnescape("\\x41BCz")), "\u41bcz")
  assert.deepEqual(csharpUnescape("\\d"), { ok: false, error: '"\\d" is not a C# escape sequence; the compiler reports CS1009 "Unrecognized escape sequence" (line 1, column 1).' })
  assert.deepEqual(csharpUnescape("\\xg"), { ok: false, error: "\\x in C# needs 1 to 4 hex digits, as in \\x41 (line 1, column 1)." })
  assert.deepEqual(csharpUnescape("\\u12"), { ok: false, error: "\\u in C# must be followed by 4 hex digits (line 1, column 1)." })
  assert.deepEqual(csharpUnescape("\\U00110000"), { ok: false, error: "\\U in C# needs 8 hex digits for a code point up to 0010FFFF, as in \\U0001F600 (line 1, column 1)." })
  assert.deepEqual(csharpUnescape("a\\"), { ok: false, error: "The text ends with a single backslash; C# writes a literal backslash as \\\\ (line 1, column 2)." })
  assert.deepEqual(csharpEscape(""), { ok: false, error: "Enter the text to put inside a C# string first." })
  assert.deepEqual(csharpUnescape(""), { ok: false, error: "Enter an escaped C# string first." })
})
