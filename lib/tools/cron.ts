import { fail, ok, type ToolResult } from "./types"

/**
 * Standard (Vixie / cronie) 5-field cron expressions: minute, hour, day of month,
 * month, day of week. Supports *, lists, ranges, steps, month and weekday names,
 * 7 as Sunday and the @yearly … @hourly macros. Quartz-style seconds, ?, L, W and #
 * are rejected with an explanation.
 */

type Item =
  | { kind: "all" }
  | { kind: "value"; v: number }
  | { kind: "range"; a: number; b: number }
  | { kind: "step"; n: number; a?: number; b?: number }

type Field = { raw: string; items: Item[]; values: number[]; star: boolean }

type Spec = { name: string; noun: string; min: number; max: number; names?: string[] }

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

const SPECS: Spec[] = [
  { name: "Minute", noun: "minute", min: 0, max: 59 },
  { name: "Hour", noun: "hour", min: 0, max: 23 },
  { name: "Day of month", noun: "day", min: 1, max: 31 },
  { name: "Month", noun: "month", min: 1, max: 12, names: MONTHS },
  { name: "Day of week", noun: "day of the week", min: 0, max: 7, names: DAYS },
]

const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
}

const CRON_TOKEN = new RegExp(`^(?:[\\d*?LW#,/-]|${[...MONTHS, ...DAYS].join("|")})+$`, "i")

export type CronSchedule = { fields: Field[]; macro?: string; command?: string }

function parseNumber(token: string, spec: Spec): number | string {
  if (/^\d+$/.test(token)) {
    const n = Number(token)
    if (n < spec.min || n > spec.max) return `${spec.name} value ${token} is out of range; use ${spec.min}–${spec.max}.`
    return n
  }
  const i = spec.names?.indexOf(token.toUpperCase()) ?? -1
  if (i >= 0) return spec.names === MONTHS ? i + 1 : i
  if (spec.names) {
    return `"${token}" is not a valid ${spec.noun} in the ${spec.name.toLowerCase()} field. Use ${spec.min}–${spec.max} or a three-letter name such as ${spec.names[1]}.`
  }
  return `"${token}" is not a valid ${spec.name.toLowerCase()}. Use a number from ${spec.min} to ${spec.max}.`
}

function parseField(raw: string, spec: Spec): Field | string {
  const items: Item[] = []
  const set = new Set<number>()
  for (const part of raw.split(",")) {
    if (part === "") return `The ${spec.name.toLowerCase()} field "${raw}" has an empty list item.`
    const [base, stepText, extra] = part.split("/")
    if (extra !== undefined) return `"${part}" has more than one / in the ${spec.name.toLowerCase()} field.`
    let n: number | undefined
    if (stepText !== undefined) {
      if (!/^\d+$/.test(stepText) || Number(stepText) === 0) return `The step in "${part}" must be a whole number of 1 or more.`
      n = Number(stepText)
    }
    let a: number, b: number
    let item: Item
    if (base === "*") {
      a = spec.min
      b = spec.names === DAYS ? 6 : spec.max
      item = n === undefined ? { kind: "all" } : { kind: "step", n }
    } else if (base.includes("-")) {
      const [x, y, more] = base.split("-")
      if (more !== undefined || x === "" || y === "") return `"${part}" is not a valid range in the ${spec.name.toLowerCase()} field.`
      const pa = parseNumber(x, spec)
      if (typeof pa === "string") return pa
      const pb = parseNumber(y, spec)
      if (typeof pb === "string") return pb
      if (pa > pb) return `The range "${base}" in the ${spec.name.toLowerCase()} field runs backwards; write the smaller value first.`
      a = pa
      b = pb
      item = n === undefined ? { kind: "range", a, b } : { kind: "step", n, a, b }
    } else {
      const pv = parseNumber(base, spec)
      if (typeof pv === "string") return pv
      a = pv
      // "5/15" means "from 5 to the end, every 15"
      b = n === undefined ? pv : spec.names === DAYS ? 6 : spec.max
      item = n === undefined ? { kind: "value", v: pv } : { kind: "step", n, a }
    }
    for (let v = a; v <= b; v += n ?? 1) set.add(spec.names === DAYS && v === 7 ? 0 : v)
    items.push(item)
  }
  const values = [...set].sort((x, y) => x - y)
  return { raw, items, values, star: raw.startsWith("*") }
}

export function parseCron(input: string): CronSchedule | string {
  const text = input.trim()
  if (!text) return "Enter a cron expression, such as */15 * * * *."
  const line = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
  if (line.length === 0) return "The input only contains comments; enter a cron expression."
  if (line.length > 1) return "Enter one cron expression at a time; the input has several lines."
  let parts = line[0].split(/\s+/)
  let macro: string | undefined
  if (parts[0].startsWith("@")) {
    const m = parts[0].toLowerCase()
    if (m === "@reboot") return { fields: [], macro: m, command: parts.slice(1).join(" ") || undefined }
    if (!MACROS[m]) return `"${parts[0]}" is not a cron macro. Use @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly or @reboot.`
    macro = m
    parts = [...MACROS[m].split(" "), ...parts.slice(1)]
  }
  if (parts.length < 5) {
    return `A cron expression needs 5 fields (minute, hour, day of month, month, day of week), but "${line[0]}" has ${parts.length}.`
  }
  if (!macro && parts.length > 5 && CRON_TOKEN.test(parts[5])) {
    return "This looks like a 6- or 7-field expression with seconds or years (Quartz, Spring or AWS style). Standard cron has 5 fields: minute, hour, day of month, month and day of week."
  }
  const fieldText = parts.slice(0, 5)
  for (const f of fieldText) {
    if (/[?LW#]/i.test(f.replace(/[A-Z]{3}/gi, (w) => ([...MONTHS, ...DAYS].includes(w.toUpperCase()) ? "" : w)))) {
      return `"${f}" uses ?, L, W or #, which are Quartz extensions. Standard cron doesn't support them; use * for "any" instead of ?.`
    }
  }
  const fields: Field[] = []
  for (let i = 0; i < 5; i++) {
    const f = parseField(fieldText[i], SPECS[i])
    if (typeof f === "string") return f
    fields.push(f)
  }
  const command = parts.slice(5).join(" ") || undefined
  return { fields, macro, command }
}

/* ---------------- DESCRIPTION ---------------- */

const pad = (n: number) => String(n).padStart(2, "0")

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")
  return `${n}${s}`
}

function joinList(parts: string[]): string {
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`
}

function itemsText(items: Item[], fmt: (v: number) => string, unit: string): string {
  return joinList(
    items.map((it) => {
      if (it.kind === "value") return fmt(it.v)
      if (it.kind === "range") return `${fmt(it.a)} through ${fmt(it.b)}`
      if (it.kind === "step") {
        const every = `every ${ordinal(it.n)} ${unit}`
        if (it.a === undefined) return every
        return it.b === undefined ? `${every} from ${fmt(it.a)}` : `${every} from ${fmt(it.a)} through ${fmt(it.b)}`
      }
      return `every ${unit}`
    }),
  )
}

/** "minute 5", "every 15th minute": the noun is only written before plain values and ranges. */
const withNoun = (items: Item[], noun: string, text: string) =>
  items[0].kind === "value" || items[0].kind === "range" ? `${noun} ${text}` : text

const all = (f: Field) => f.items.length === 1 && f.items[0].kind === "all"
const onlyValues = (f: Field) => f.items.every((i) => i.kind === "value")

const dayName = (v: number) => DAY_NAMES[v % 7]
const monthName = (v: number) => MONTH_NAMES[v - 1]

export function describeCron({ fields }: CronSchedule): string {
  const [min, hour, dom, month, dow] = fields
  let time: string
  if (onlyValues(min) && onlyValues(hour) && min.values.length * hour.values.length <= 6) {
    time = "At " + joinList(hour.values.flatMap((h) => min.values.map((m) => `${pad(h)}:${pad(m)}`)))
  } else {
    time = all(min) ? "Every minute" : "At " + withNoun(min.items, "minute", itemsText(min.items, String, "minute"))
    if (!all(hour)) {
      const only = hour.items.length === 1 ? hour.items[0] : undefined
      time +=
        only?.kind === "range"
          ? ` past every hour from ${only.a} through ${only.b}`
          : " past " + withNoun(hour.items, "hour", itemsText(hour.items, String, "hour"))
    } else if (!all(min)) {
      time += " past every hour"
    }
  }
  const domText = all(dom) ? "" : "on " + withNoun(dom.items, "day", itemsText(dom.items, String, "day")) + " of the month"
  const dowText = all(dow) ? "" : "on " + itemsText(dow.items, dayName, "day of the week")
  let days = ""
  if (domText && dowText) {
    // Vixie cron: when both fields are restricted (neither starts with *), either one may match
    days = !dom.star && !dow.star ? ` ${domText}, or ${dowText}` : ` ${domText}, but only ${dowText}`
  } else if (domText || dowText) {
    days = ` ${domText || dowText}`
  }
  const months = all(month) ? "" : " in " + itemsText(month.items, monthName, "month")
  return `${time}${days}${months}.`
}

function valuesText(f: Field, i: number): string {
  const spec = SPECS[i]
  if (all(f)) return `* (every ${spec.noun})`
  const fmt = i === 3 ? monthName : i === 4 ? dayName : String
  const shown = f.values.slice(0, 16).map(fmt).join(", ")
  if (shown === f.raw) return shown
  return `${f.raw} → ${shown}${f.values.length > 16 ? `, … (${f.values.length} values)` : ""}`
}

/* ---------------- NEXT RUNS ---------------- */

type Clock = {
  make: (y: number, mo: number, d: number, h?: number, mi?: number) => Date
  parts: (t: Date) => { y: number; mo: number; d: number; h: number; mi: number; dow: number }
}

const UTC_CLOCK: Clock = {
  make: (y, mo, d, h = 0, mi = 0) => new Date(Date.UTC(y, mo, d, h, mi)),
  parts: (t) => ({ y: t.getUTCFullYear(), mo: t.getUTCMonth(), d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), dow: t.getUTCDay() }),
}

const LOCAL_CLOCK: Clock = {
  make: (y, mo, d, h = 0, mi = 0) => new Date(y, mo, d, h, mi),
  parts: (t) => ({ y: t.getFullYear(), mo: t.getMonth(), d: t.getDate(), h: t.getHours(), mi: t.getMinutes(), dow: t.getDay() }),
}

/** 28 years: every weekday/date combination repeats within that, so a schedule with no run in it never runs. */
const SEARCH_DAYS = 366 * 28

export function nextRuns(schedule: CronSchedule, from: Date, count: number, utc: boolean): Date[] {
  const [min, hour, dom, month, dow] = schedule.fields
  const clock = utc ? UTC_CLOCK : LOCAL_CLOCK
  const start = new Date(Math.floor(from.getTime() / 60000) * 60000 + 60000)
  const s = clock.parts(start)
  const runs: Date[] = []
  const domSet = new Set(dom.values), dowSet = new Set(dow.values), monthSet = new Set(month.values)
  const either = !dom.star && !dow.star
  for (let i = 0; i < SEARCH_DAYS && runs.length < count; i++) {
    const day = clock.make(s.y, s.mo, s.d + i, 12)
    const p = clock.parts(day)
    if (!monthSet.has(p.mo + 1)) continue
    const domOk = domSet.has(p.d), dowOk = dowSet.has(p.dow)
    if (either ? !(domOk || dowOk) : !(domOk && dowOk)) continue
    for (const h of hour.values) {
      for (const m of min.values) {
        const t = clock.make(p.y, p.mo, p.d, h, m)
        if (t < start) continue
        const q = clock.parts(t)
        if (q.h !== h || q.mi !== m) continue // skipped by a daylight-saving change
        runs.push(t)
        if (runs.length === count) return runs
      }
    }
  }
  return runs
}

function formatRun(t: Date, utc: boolean): string {
  const p = (utc ? UTC_CLOCK : LOCAL_CLOCK).parts(t)
  return `${DAY_NAMES[p.dow].slice(0, 3)} ${p.y}-${pad(p.mo + 1)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`
}

function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "local time"
  } catch {
    return "local time"
  }
}

export const NEXT_RUNS = 10

/** Explains an expression and lists its next runs after `from` (defaults to now). */
export function explainCron(input: string, options: { utc?: boolean } = {}, from: Date = new Date()): ToolResult {
  const schedule = parseCron(input)
  if (typeof schedule === "string") return fail(schedule)
  if (schedule.macro === "@reboot") {
    const lines = ["Runs: Once, when the cron daemon starts (usually at boot). It has no time schedule."]
    if (schedule.command) lines.push("", `Command: ${schedule.command}`)
    return ok(lines.join("\n"))
  }
  const lines = [`Runs: ${describeCron(schedule)}`, ""]
  if (schedule.macro) lines.push(`${"Macro:".padEnd(14)}${schedule.macro} = ${MACROS[schedule.macro]}`)
  schedule.fields.forEach((f, i) => lines.push(`${(SPECS[i].name + ":").padEnd(14)}${valuesText(f, i)}`))
  if (schedule.command) lines.push(`${"Command:".padEnd(14)}${schedule.command}`)
  const utc = options.utc === true
  const runs = nextRuns(schedule, from, NEXT_RUNS, utc)
  if (runs.length === 0) {
    return fail(`"${input.trim()}" never runs: no date matches its day of month and month (for example, February has no day 30).`)
  }
  lines.push("", `Next ${runs.length} runs (${utc ? "UTC" : localZone()}):`, ...runs.map((t) => "  " + formatRun(t, utc)))
  const note = !schedule.fields[2].star && !schedule.fields[4].star
    ? "Both day fields are set, so cron runs on a day that matches either one, not both."
    : undefined
  return ok(lines.join("\n"), note)
}
