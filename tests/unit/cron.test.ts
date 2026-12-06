import { test } from "node:test"
import assert from "node:assert/strict"
import { explainCron, nextRuns, parseCron, type CronSchedule } from "@/lib/tools/cron"
import type { ToolResult } from "@/lib/tools/types"

const FROM = new Date(Date.UTC(2026, 11, 6, 10, 17, 30)) // Sunday 2026-12-06 10:17:30 UTC

const out = (r: ToolResult) => {
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const err = (r: ToolResult) => {
  assert.ok(!r.ok, "expected an error")
  return r.error
}
const runs = (expr: string, n = 5) => {
  const s = parseCron(expr)
  assert.ok(typeof s !== "string", String(s))
  return nextRuns(s as CronSchedule, FROM, n, true).map((d) => d.toISOString().slice(0, 16))
}
const first = (expr: string) => out(explainCron(expr, { utc: true }, FROM)).split("\n")[0]

test("cron: plain-English descriptions", () => {
  assert.equal(first("* * * * *"), "Runs: Every minute.")
  assert.equal(first("0 9 * * 1-5"), "Runs: At 09:00 on Monday through Friday.")
  assert.equal(first("*/15 9-17 * * 1-5"), "Runs: At every 15th minute past every hour from 9 through 17 on Monday through Friday.")
  assert.equal(first("0 */2 * * *"), "Runs: At minute 0 past every 2nd hour.")
  assert.equal(first("15 * * * *"), "Runs: At minute 15 past every hour.")
  assert.equal(first("30 2 1,15 * *"), "Runs: At 02:30 on day 1 and 15 of the month.")
  assert.equal(first("0 9,12,17 * * *"), "Runs: At 09:00, 12:00 and 17:00.")
  assert.equal(first("0 0 1 jan-mar *"), "Runs: At 00:00 on day 1 of the month in January through March.")
  assert.equal(first("@weekly"), "Runs: At 00:00 on Sunday.")
  assert.equal(first("0 0 * * 7"), "Runs: At 00:00 on Sunday.")
})

test("cron: full output with fields, command and next runs", () => {
  assert.equal(
    out(explainCron("0 22 * * MON-FRI /usr/local/bin/backup.sh --full", { utc: true }, FROM)),
    [
      "Runs: At 22:00 on Monday through Friday.",
      "",
      "Minute:       0",
      "Hour:         22",
      "Day of month: * (every day)",
      "Month:        * (every month)",
      "Day of week:  MON-FRI → Monday, Tuesday, Wednesday, Thursday, Friday",
      "Command:      /usr/local/bin/backup.sh --full",
      "",
      "Next 10 runs (UTC):",
      "  Mon 2026-12-07 22:00",
      "  Tue 2026-12-08 22:00",
      "  Wed 2026-12-09 22:00",
      "  Thu 2026-12-10 22:00",
      "  Fri 2026-12-11 22:00",
      "  Mon 2026-12-14 22:00",
      "  Tue 2026-12-15 22:00",
      "  Wed 2026-12-16 22:00",
      "  Thu 2026-12-17 22:00",
      "  Fri 2026-12-18 22:00",
    ].join("\n"),
  )
  assert.match(out(explainCron("@reboot /opt/start.sh")), /^Runs: Once, when the cron daemon starts.*\n\nCommand: \/opt\/start.sh$/)
})

test("cron: next runs start after the current minute", () => {
  assert.deepEqual(runs("* * * * *", 2), ["2026-12-06T10:18", "2026-12-06T10:19"])
  assert.deepEqual(runs("17 10 * * *", 1), ["2026-12-07T10:17"])
  assert.deepEqual(runs("0 0 29 2 *", 2), ["2028-02-29T00:00", "2032-02-29T00:00"])
})

test("cron: day of month OR day of week when both are restricted (Vixie rule)", () => {
  assert.deepEqual(runs("0 9 1 * MON", 3), ["2026-12-07T09:00", "2026-12-14T09:00", "2026-12-21T09:00"])
  assert.deepEqual(runs("0 9 1 * MON", 5).slice(3), ["2026-12-28T09:00", "2027-01-01T09:00"])
  const r = explainCron("0 9 1 * MON", { utc: true }, FROM)
  assert.ok(r.ok && r.note?.includes("either one"))
  // a field starting with * keeps AND: odd days that are also Mondays
  assert.deepEqual(runs("0 9 */2 * MON", 2), ["2026-12-07T09:00", "2026-12-21T09:00"])
})

/* brute force: test every minute, to check the fast search on many expressions */
function bruteForce(s: CronSchedule, n: number): string[] {
  const [mi, h, dom, mo, dow] = s.fields.map((f) => new Set(f.values))
  const either = !s.fields[2].star && !s.fields[4].star
  const found: string[] = []
  for (let t = Math.floor(FROM.getTime() / 60000) * 60000 + 60000; found.length < n; t += 60000) {
    const d = new Date(t)
    if (!mi.has(d.getUTCMinutes()) || !h.has(d.getUTCHours()) || !mo.has(d.getUTCMonth() + 1)) continue
    const a = dom.has(d.getUTCDate()), b = dow.has(d.getUTCDay())
    if (either ? a || b : a && b) found.push(d.toISOString().slice(0, 16))
  }
  return found
}

test("cron: next runs agree with a minute-by-minute search", () => {
  const pick = (opts: string[], i: number) => opts[i % opts.length]
  const mins = ["*", "0", "*/7", "5,35", "10-20/5"], hours = ["*", "3", "*/5", "8-17", "0,12"]
  const doms = ["*", "1", "13", "*/10", "28-31"], months = ["*", "2", "jun-aug", "*/4"], dows = ["*", "0", "fri", "1-5", "6,7"]
  for (let i = 0; i < 60; i++) {
    const expr = [pick(mins, i), pick(hours, i * 3 + 1), pick(doms, i * 7 + 2), pick(months, i * 5 + 3), pick(dows, i * 11 + 4)].join(" ")
    const s = parseCron(expr) as CronSchedule
    assert.deepEqual(runs(expr, 4), bruteForce(s, 4), expr)
  }
})

test("cron: Unicode, Quartz syntax and invalid input", () => {
  assert.equal(err(explainCron("")), "Enter a cron expression, such as */15 * * * *.")
  assert.equal(err(explainCron("🚀 * * * *")), '"🚀" is not a valid minute. Use a number from 0 to 59.')
  assert.equal(err(explainCron("0 9 * * Montag")), '"Montag" is not a valid day of the week in the day of week field. Use 0–7 or a three-letter name such as MON.')
  assert.equal(err(explainCron("0 9 * *")), 'A cron expression needs 5 fields (minute, hour, day of month, month, day of week), but "0 9 * *" has 4.')
  assert.match(err(explainCron("0 0 9 ? * MON-FRI")), /^This looks like a 6- or 7-field expression/)
  assert.match(err(explainCron("0 9 * * ?")), /Quartz extensions/)
  assert.match(err(explainCron("0 0 L * *")), /Quartz extensions/)
  assert.equal(err(explainCron("60 * * * *")), "Minute value 60 is out of range; use 0–59.")
  assert.equal(err(explainCron("5-1 * * * *")), 'The range "5-1" in the minute field runs backwards; write the smaller value first.')
  assert.equal(err(explainCron("*/0 * * * *")), 'The step in "*/0" must be a whole number of 1 or more.')
  assert.equal(err(explainCron("@sometimes")), '"@sometimes" is not a cron macro. Use @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly or @reboot.')
  assert.match(err(explainCron("0 0 30 2 *")), /never runs/)
  assert.equal(err(explainCron("0 9 * * *\n0 10 * * *")), "Enter one cron expression at a time; the input has several lines.")
  assert.match(out(explainCron("# nightly\n0 3 * * *", { utc: true }, FROM)), /^Runs: At 03:00\./)
})
