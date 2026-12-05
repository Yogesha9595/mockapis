import { fail, ok, type ToolResult } from "./types"
import { CSS_NAMED_COLORS } from "./cssColors"

/**
 * Colour converter: reads one CSS colour (hex, rgb(), hsl() or a
 * named colour) and writes it as HEX, RGB, HSL, HSV and CMYK, plus its WCAG
 * contrast ratio against white and black.
 */

type RGBA = { r: number; g: number; b: number; a: number } // r, g, b 0–255 (may be fractional), a 0–1

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const round = (n: number, d = 0) => {
  const f = 10 ** d
  return Math.round(n * f) / f
}

/** "50%" → 0.5 × scale, "128" → 128; NaN when not a number */
function num(token: string, percentScale: number): number {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%?)$/i.exec(token)
  if (!m) return NaN
  return m[2] ? (Number(m[1]) / 100) * percentScale : Number(m[1])
}

/** Hue in degrees from "120", "120deg", "0.5turn", "3.14rad", "200grad" */
function hue(token: string): number {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|turn|rad|grad)?$/i.exec(token)
  if (!m) return NaN
  const v = Number(m[1])
  const unit = (m[2] ?? "deg").toLowerCase()
  const deg = unit === "turn" ? v * 360 : unit === "rad" ? (v * 180) / Math.PI : unit === "grad" ? v * 0.9 : v
  return ((deg % 360) + 360) % 360
}

/** Arguments of rgb()/hsl(): commas or spaces, with an optional "/ alpha" */
function args(body: string): string[] | null {
  const parts = body.includes(",") ? body.split(",").map((s) => s.trim()) : body.replace("/", " / ").trim().split(/\s+/)
  const slash = parts.indexOf("/")
  if (slash !== -1) {
    if (slash !== 3 || parts.length !== 5) return null
    parts.splice(slash, 1)
  }
  return parts.length === 3 || parts.length === 4 ? parts : null
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}

export function parseColor(raw: string): { ok: true; color: RGBA } | { ok: false; error: string } {
  const input = raw.trim().toLowerCase()
  if (!input) return { ok: false, error: "Enter a colour such as #15803d, rgb(21 128 61) or teal first." }

  if (CSS_NAMED_COLORS[input]) return parseColor(CSS_NAMED_COLORS[input])
  if (input === "transparent") return { ok: true, color: { r: 0, g: 0, b: 0, a: 0 } }

  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(input)
  if (hex) {
    let h = hex[1]
    if (h.length <= 4) h = [...h].map((c) => c + c).join("")
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16)
    return { ok: true, color: { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? round(n(6) / 255, 3) : 1 } }
  }
  if (input.startsWith("#")) {
    return { ok: false, error: `"${raw.trim()}" is not a hex colour: use 3, 4, 6 or 8 hex digits, such as #0f0 or #00ff00.` }
  }

  const fn = /^(rgba?|hsla?)\(\s*(.*?)\s*\)$/.exec(input)
  if (fn) {
    const parts = args(fn[2])
    const name = fn[1].replace("a", "")
    if (!parts) return { ok: false, error: `${name}() needs 3 values and an optional alpha, such as ${name === "rgb" ? "rgb(21 128 61 / 50%)" : "hsl(142 72% 29%)"}.` }
    const alpha = parts[3] === undefined ? 1 : num(parts[3], 1)
    if (name === "rgb") {
      const [r, g, b] = parts.slice(0, 3).map((p) => num(p, 255))
      if ([r, g, b, alpha].some(Number.isNaN)) return { ok: false, error: "rgb() values must be numbers from 0 to 255 or percentages." }
      return { ok: true, color: { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: clamp(alpha, 0, 1) } }
    }
    const h = hue(parts[0])
    const s = num(parts[1].endsWith("%") ? parts[1] : `${parts[1]}%`, 1)
    const l = num(parts[2].endsWith("%") ? parts[2] : `${parts[2]}%`, 1)
    if ([h, s, l, alpha].some(Number.isNaN)) return { ok: false, error: "hsl() needs a hue in degrees and saturation and lightness as percentages." }
    const [r, g, b] = hslToRgb(h, clamp(s, 0, 1), clamp(l, 0, 1))
    return { ok: true, color: { r, g, b, a: clamp(alpha, 0, 1) } }
  }

  return {
    ok: false,
    error: `"${raw.trim()}" isn't a colour this tool understands. Use hex (#1e90ff), rgb(), hsl() or a CSS colour name such as dodgerblue.`,
  }
}

/* ---------------- output ---------------- */

const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0")

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l * 100]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(h * 60 + 360) % 360, s * 100, l * 100]
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  const d = max - min
  const [h] = rgbToHsl(r, g, b)
  return [d === 0 ? 0 : h, max === 0 ? 0 : (d / max) * 100, max * 100]
}

/** WCAG 2 relative luminance */
function luminance({ r, g, b }: RGBA): number {
  const c = [r, g, b].map((v) => {
    const s = clamp(v, 0, 255) / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

export function contrastRatio(a: RGBA, b: RGBA): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

function rating(ratio: number): string {
  if (ratio >= 7) return "AAA"
  if (ratio >= 4.5) return "AA"
  if (ratio >= 3) return "AA large text only"
  return "fails"
}

export function convertColor(input: string): ToolResult {
  const parsed = parseColor(input)
  if (!parsed.ok) return fail(parsed.error)
  const c = parsed.color
  const R = Math.round(clamp(c.r, 0, 255))
  const G = Math.round(clamp(c.g, 0, 255))
  const B = Math.round(clamp(c.b, 0, 255))
  const opaque = c.a >= 1
  const a = round(c.a, 3)
  const [h, s, l] = rgbToHsl(R, G, B)
  const [hv, sv, vv] = rgbToHsv(R, G, B)
  const k = 1 - Math.max(R, G, B) / 255
  const cmyk = k === 1 ? [0, 0, 0, 100] : [(1 - R / 255 - k) / (1 - k), (1 - G / 255 - k) / (1 - k), (1 - B / 255 - k) / (1 - k), k].map((v) => round(v * 100))
  const hex = `#${hex2(R)}${hex2(G)}${hex2(B)}`
  const name = Object.entries(CSS_NAMED_COLORS).find(([, v]) => v === hex)?.[0]
  const solid = { r: R, g: G, b: B, a: 1 }
  const white = contrastRatio(solid, { r: 255, g: 255, b: 255, a: 1 })
  const black = contrastRatio(solid, { r: 0, g: 0, b: 0, a: 1 })

  const lines = [
    `HEX:   ${opaque ? hex : `${hex}${hex2(c.a * 255)}`}`,
    `RGB:   ${opaque ? `rgb(${R} ${G} ${B})` : `rgb(${R} ${G} ${B} / ${a})`}`,
    `HSL:   ${opaque ? `hsl(${round(h)} ${round(s)}% ${round(l)}%)` : `hsl(${round(h)} ${round(s)}% ${round(l)}% / ${a})`}`,
    `HSV:   ${round(hv)}°, ${round(sv)}%, ${round(vv)}%`,
    `CMYK:  ${cmyk.map((v) => `${v}%`).join(", ")}`,
    ...(name ? [`Name:  ${name}`] : []),
    `Contrast with white: ${round(white, 2)}:1 (${rating(white)})`,
    `Contrast with black: ${round(black, 2)}:1 (${rating(black)})`,
  ]
  return ok(lines.join("\n"), opaque ? undefined : "Contrast is calculated for the opaque colour; transparency depends on the background.")
}
