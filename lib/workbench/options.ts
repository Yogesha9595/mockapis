/**
 * Per-tool options (e.g. JSON indent), remembered in localStorage.
 * Stored values are checked against the tool's option list, so a renamed or
 * removed option, or a hand-edited value, falls back to the default.
 */

export type SelectOption = {
  id: string
  label: string
  type: "select"
  choices: { value: string; label: string }[]
  default: string
}

export type ToggleOption = {
  id: string
  label: string
  type: "toggle"
  default: boolean
}

export type ToolOption = SelectOption | ToggleOption

export type OptionValues = Record<string, string | boolean>

export function defaultOptions(options: readonly ToolOption[] = []): OptionValues {
  return Object.fromEntries(options.map((o) => [o.id, o.default]))
}

/** Known options only, each with a valid value; anything else becomes the default. */
export function sanitizeOptions(options: readonly ToolOption[] = [], raw: unknown): OptionValues {
  const values = defaultOptions(options)
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return values
  const stored = raw as Record<string, unknown>
  for (const o of options) {
    const v = stored[o.id]
    if (o.type === "select" && typeof v === "string" && o.choices.some((c) => c.value === v)) values[o.id] = v
    if (o.type === "toggle" && typeof v === "boolean") values[o.id] = v
  }
  return values
}

export function parseOptions(options: readonly ToolOption[] = [], raw: string | null): OptionValues {
  if (!raw) return defaultOptions(options)
  try {
    return sanitizeOptions(options, JSON.parse(raw))
  } catch {
    return defaultOptions(options)
  }
}

export function serializeOptions(values: OptionValues): string {
  return JSON.stringify(values)
}
