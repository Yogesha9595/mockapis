/**
 * Small text helpers for the workbench: character/line counts and download names.
 */

export type TextStats = { characters: number; lines: number }

/**
 * Characters are Unicode code points (an emoji such as 🚀 counts as 1, not as
 * 2 UTF-16 units). Lines = line breaks + 1; empty text has 0 lines.
 * A single pass, fast enough for 5 MB on every keystroke.
 */
export function textStats(text: string): TextStats {
  if (text === "") return { characters: 0, lines: 0 }
  let characters = text.length
  let lines = 1
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c === 10) lines++
    // A low surrogate right after a high surrogate is the second half of one code point
    else if (c >= 0xdc00 && c <= 0xdfff && i > 0) {
      const prev = text.charCodeAt(i - 1)
      if (prev >= 0xd800 && prev <= 0xdbff) characters--
    }
  }
  return { characters, lines }
}

export function formatStats({ characters, lines }: TextStats): string {
  const n = (v: number) => v.toLocaleString("en-US")
  return `${n(characters)} ${characters === 1 ? "character" : "characters"} · ${n(lines)} ${lines === 1 ? "line" : "lines"}`
}

/** "Encode form (+ for spaces)" → "encode-form-for-spaces" */
function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "")
}

/**
 * Download file name: "<source>-<action>.<ext>". The source is the uploaded
 * or loaded file's name without its extension, or the tool's slug.
 * e.g. ("data.json", "Format", "json") → "data-format.json"
 */
export function downloadFileName({
  sourceName,
  slug,
  action,
  extension,
}: {
  sourceName?: string | null
  slug: string
  action?: string | null
  extension: string
}): string {
  const stem = sourceName ? slugify(sourceName.replace(/\.[^.]*$/, "")) : ""
  const actionPart = action ? slugify(action) : "result"
  return `${stem || slug}-${actionPart || "result"}.${extension}`
}
