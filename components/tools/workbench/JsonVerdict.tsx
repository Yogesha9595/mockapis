import { CircleCheck, CircleX, FileSearch } from "lucide-react"

import Button from "@/components/ui/Button"
import type { JsonErrorLocation } from "@/lib/tools/json"

export type Verdict = { valid: true; summary: string } | { valid: false; error: string; location: JsonErrorLocation | null }

/** "Invalid JSON: Unexpected token …" → "Unexpected token …" */
export const errorDetail = (error: string) => error.replace(/^Invalid JSON: /, "")

/** The text around a JSON error, with a marker under the failing character. */
export function ErrorExcerpt({ location }: { location: JsonErrorLocation }) {
  if (!location.excerpt) return null
  return (
    <pre
      className="mt-3 overflow-x-auto rounded-control border border-border bg-card p-3 font-mono text-xs leading-relaxed text-foreground"
      tabIndex={0}
      role="group"
      aria-label={`Text of line ${location.line} around the error`}
    >
      <code>{location.excerpt}</code>
      <span aria-hidden="true" className="text-danger">{`\n${" ".repeat(location.caret)}^`}</span>
    </pre>
  )
}

/** Validation result: waiting, valid (with a summary) or invalid (with the position). */
export default function JsonVerdict({
  verdict,
  minHeight,
  prompt,
  onGoToError,
}: {
  verdict: Verdict | null
  minHeight: number
  prompt: string
  onGoToError: (location: JsonErrorLocation) => void
}) {
  return (
    <div style={{ minHeight }} className="p-4">
      {/* Persistent live region: only the verdict text is announced */}
      <div role="status">
        {!verdict && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <FileSearch className="h-5 w-5 shrink-0" aria-hidden="true" />
            {prompt}
          </p>
        )}
        {verdict?.valid && (
          <div className="rounded-control border border-success-border bg-success-bg p-4 text-success">
            <p className="flex items-center gap-2 text-lg font-semibold">
              <CircleCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
              Valid JSON
            </p>
            <p className="mt-1 text-sm">{verdict.summary}</p>
          </div>
        )}
        {verdict && !verdict.valid && (
          <div className="rounded-control border border-danger-border bg-danger-bg p-4 text-danger">
            <p className="flex items-center gap-2 text-lg font-semibold">
              <CircleX className="h-6 w-6 shrink-0" aria-hidden="true" />
              {verdict.error.startsWith("Invalid JSON") ? "Invalid JSON" : "Nothing to validate"}
            </p>
            <p className="mt-1 break-words text-sm">{errorDetail(verdict.error)}</p>
          </div>
        )}
      </div>
      {verdict && !verdict.valid && verdict.location && (
        <>
          <ErrorExcerpt location={verdict.location} />
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => onGoToError(verdict.location!)}>
            Go to line {verdict.location.line}
          </Button>
        </>
      )}
    </div>
  )
}
