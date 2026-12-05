"use client"

import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Copy, Globe, History, Link2, Trash2, X } from "lucide-react"

import Button from "@/components/ui/Button"
import { loadUrl, MAX_URL_BYTES } from "@/lib/workbench/loadUrl"
import { createShareLink, MAX_SHARE_URL_LENGTH, type ShareLinkResult } from "@/lib/workbench/share"
import { historyPreview, HISTORY_LIMIT, MAX_HISTORY_ENTRY_BYTES, type HistoryEntry } from "@/lib/workbench/history"
import { formatStats, textStats } from "@/lib/workbench/text"
import type { OptionValues, ToolOption } from "@/lib/workbench/options"

const fmt = (n: number) => n.toLocaleString("en-US")

/* ---------------- shared frame ---------------- */

/** Bordered box under the toolbar. Escape or the × button closes it. */
function PanelFrame({
  title,
  icon,
  onClose,
  children,
  labelId,
}: {
  title: string
  icon: ReactNode
  onClose: () => void
  children: ReactNode
  labelId: string
}) {
  return (
    <section
      aria-labelledby={labelId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation()
          onClose()
        }
      }}
      className="mb-4 rounded-container border border-border bg-card p-4 shadow-card"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={labelId} className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {icon}
          {title}
        </h2>
        <Button size="icon" variant="ghost" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} className="h-8 w-8">
          <X className="h-4 w-4" />
        </Button>
      </div>
      {children}
    </section>
  )
}

const fieldClass =
  "h-10 w-full min-w-0 rounded-control border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted"

/* ---------------- Load URL ---------------- */

export function UrlPanel({
  onLoaded,
  onError,
  onClose,
}: {
  onLoaded: (text: string, name: string) => void
  onError: (message: string) => void
  onClose: () => void
}) {
  const labelId = useId()
  const inputId = useId()
  const hintId = useId()
  const fieldRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [url, setUrl] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fieldRef.current?.focus()
    return () => abortRef.current?.abort()
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    const result = await loadUrl(url, { signal: controller.signal })
    if (controller.signal.aborted) return
    setLoading(false)
    if (result.ok) onLoaded(result.text, result.name)
    else onError(result.error)
  }

  return (
    <PanelFrame title="Load from URL" icon={<Globe className="h-4 w-4" aria-hidden="true" />} onClose={onClose} labelId={labelId}>
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          Public URL
        </label>
        <input
          ref={fieldRef}
          id={inputId}
          type="url"
          inputMode="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/data.json"
          aria-describedby={hintId}
          className={fieldClass}
        />
        <Button type="submit" loading={loading} className="shrink-0">
          Load
        </Button>
      </form>
      <p id={hintId} className="mt-2 text-xs leading-relaxed text-muted">
        Your browser requests this URL directly from that site. It does not go through DevUtilities Lab. No cookies are
        sent, and the response (up to {fmt(MAX_URL_BYTES / 1024 / 1024)} MB) is only placed in the input box. Many sites
        don&apos;t allow other websites to read them (CORS); for those, download the file and use Upload file.
      </p>
    </PanelFrame>
  )
}

/* ---------------- Share link ---------------- */

export function SharePanel({ input, onClose, onCopied }: { input: string; onClose: () => void; onCopied: (ok: boolean) => void }) {
  const labelId = useId()
  const linkId = useId()
  // The result remembers which input it was made for, so a stale link is never shown
  const [result, setResult] = useState<{ input: string; link: ShareLinkResult } | null>(null)

  useEffect(() => {
    let cancelled = false
    const base = window.location.origin + window.location.pathname
    createShareLink(base, input).then(
      (link) => !cancelled && setResult({ input, link }),
      () => !cancelled && setResult({ input, link: { ok: false, reason: "unsupported" } }),
    )
    return () => {
      cancelled = true
    }
  }, [input])

  const current = result && result.input === input ? result.link : null

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      onCopied(true)
    } catch {
      onCopied(false)
    }
  }

  return (
    <PanelFrame title="Share link" icon={<Link2 className="h-4 w-4" aria-hidden="true" />} onClose={onClose} labelId={labelId}>
      <div aria-live="polite">
        {!current && <p className="text-sm text-muted">Creating link…</p>}
        {current?.ok && (
          <>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor={linkId} className="sr-only">
                Share link
              </label>
              <input
                id={linkId}
                readOnly
                value={current.url}
                onFocus={(e) => e.currentTarget.select()}
                className={`${fieldClass} font-mono text-xs`}
              />
              <Button icon={<Copy className="h-4 w-4" />} onClick={() => copy(current.url)} className="shrink-0">
                Copy link
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">
              Link length: {fmt(current.length)} of {fmt(MAX_SHARE_URL_LENGTH)} characters.
            </p>
          </>
        )}
        {current && !current.ok && current.reason === "too-long" && (
          <p className="text-sm text-foreground">
            This input is too large for a share link: the link would be {fmt(current.length)} characters, and the limit is{" "}
            {fmt(MAX_SHARE_URL_LENGTH)}. Use Download instead and send the file.
          </p>
        )}
        {current && !current.ok && current.reason === "empty" && (
          <p className="text-sm text-foreground">Enter some input first; the link will contain it.</p>
        )}
        {current && !current.ok && current.reason === "unsupported" && (
          <p className="text-sm text-foreground">Your browser can&apos;t create share links. Update it to a current version.</p>
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        The input is compressed into the part of the link after #, which browsers never send to a server. Nothing is
        stored anywhere: anyone with the link can read the input, so don&apos;t share secrets this way.
      </p>
    </PanelFrame>
  )
}

/* ---------------- Recent inputs ---------------- */

export function HistoryPanel({
  entries,
  enabled,
  onRestore,
  onClear,
  onSetEnabled,
  onClose,
}: {
  entries: HistoryEntry[]
  enabled: boolean
  onRestore: (entry: HistoryEntry) => void
  onClear: () => void
  onSetEnabled: (enabled: boolean) => void
  onClose: () => void
}) {
  const labelId = useId()
  const switchId = useId()
  return (
    <PanelFrame title="Recent inputs" icon={<History className="h-4 w-4" aria-hidden="true" />} onClose={onClose} labelId={labelId}>
      <p className="text-xs text-muted">
        Saved only in this browser. The last {HISTORY_LIMIT} inputs you ran, up to {fmt(MAX_HISTORY_ENTRY_BYTES / 1024)} KB each.
      </p>
      {entries.length > 0 ? (
        <ol className="mt-3 max-h-64 space-y-1 overflow-auto">
          {entries.map((entry) => (
            <li key={entry.savedAt + entry.input.slice(0, 32)}>
              <button
                type="button"
                onClick={() => onRestore(entry)}
                className="flex w-full items-baseline justify-between gap-3 rounded-control px-2 py-1.5 text-left hover:bg-surface"
              >
                <span className="min-w-0 truncate font-mono text-xs text-foreground">{historyPreview(entry.input) || "(whitespace)"}</span>
                <time dateTime={new Date(entry.savedAt).toISOString()} className="shrink-0 text-xs text-muted">
                  {new Date(entry.savedAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}
                </time>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-sm text-muted">{enabled ? "Nothing saved yet. Inputs appear here after you run the tool." : "Saving is off for this tool."}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <label htmlFor={switchId} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input
            id={switchId}
            type="checkbox"
            checked={!enabled}
            onChange={(e) => onSetEnabled(!e.target.checked)}
            className="h-4 w-4 accent-[var(--primary)]"
          />
          Don&apos;t save on this tool
        </label>
        <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={onClear} disabled={entries.length === 0}>
          Clear history
        </Button>
      </div>
    </PanelFrame>
  )
}

/* ---------------- Options ---------------- */

export function OptionsBar({
  options,
  values,
  onChange,
}: {
  options: ToolOption[]
  values: OptionValues
  onChange: (id: string, value: string | boolean) => void
}) {
  const baseId = useId()
  return (
    <div role="group" aria-label="Options" className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      {options.map((o) => {
        const id = `${baseId}-${o.id}`
        if (o.type === "select") {
          return (
            <span key={o.id} className="flex items-center gap-2">
              <label htmlFor={id} className="text-muted">
                {o.label}
              </label>
              <select
                id={id}
                value={String(values[o.id])}
                onChange={(e) => onChange(o.id, e.target.value)}
                className="h-8 rounded-control border border-input bg-card px-2 text-sm text-foreground"
              >
                {o.choices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </span>
          )
        }
        return (
          <label key={o.id} htmlFor={id} className="flex cursor-pointer items-center gap-2 text-foreground">
            <input
              id={id}
              type="checkbox"
              checked={values[o.id] === true}
              onChange={(e) => onChange(o.id, e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            {o.label}
          </label>
        )
      })}
      <span className="text-xs text-muted">Remembered in this browser.</span>
    </div>
  )
}

/* ---------------- Counts ---------------- */

export function StatsLine({ text, label }: { text: string; label: string }) {
  const stats = formatStats(textStats(text))
  return (
    <p className="border-t border-border bg-surface px-3 py-1 text-xs text-muted">
      <span className="sr-only">{label}: </span>
      {stats}
    </p>
  )
}
