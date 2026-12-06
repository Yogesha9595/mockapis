"use client"

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react"
import { ChevronDown, ChevronRight, Copy } from "lucide-react"

import Button from "@/components/ui/Button"
import { parseJson } from "@/lib/tools/json"
import type { TreeSource } from "@/lib/tools/engine"
import { countLabel, expandAllPaths, flattenTree, ROOT_PATH, valuePreview, type TreeRow } from "@/lib/workbench/jsonTree"

const ROW_HEIGHT = 24
const OVERSCAN = 12
const INDENT = 16

type Notify = (kind: "success" | "error" | "info", message: string) => void
type Parsed = { ok: true; value: unknown } | { ok: false; error: string }

/**
 * Collapsible JSON tree for the input text. Only expanded nodes become rows,
 * and only the rows in view are rendered (fixed-height virtual list), so a
 * 5 MB document stays responsive.
 *
 * Keyboard (one Tab stop, ARIA tree pattern): ↑ ↓ move, → expands or goes to
 * the first child, ← collapses or goes to the parent, Home/End, Page Up/Down,
 * Enter copies the path.
 */
export default function JsonTreeView({ json, source, height, notify }: { json: string; source?: TreeSource; height: number; notify: Notify }) {
  const deferredJson = useDeferredValue(json)
  const jsonParsed = useMemo(() => (source ? null : parseJson(deferredJson)), [source, deferredJson])
  // XML or YAML input: the tool's own parser, which may load its library first
  const [sourceParsed, setSourceParsed] = useState<{ text: string; result: Parsed } | null>(null)
  useEffect(() => {
    if (!source) return
    let live = true
    void source.parse(deferredJson).then((result) => live && setSourceParsed({ text: deferredJson, result }))
    return () => {
      live = false
    }
  }, [source, deferredJson])
  const parsed: Parsed = jsonParsed ?? (sourceParsed?.text === deferredJson ? sourceParsed.result : { ok: false, error: "Reading…" })
  const treeId = useId()

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([ROOT_PATH]))
  const [active, setActive] = useState(0)
  const [scrollTop, setScrollTop] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)

  const value = parsed.ok ? parsed.value : undefined
  const rows = useMemo(() => (parsed.ok ? flattenTree(value, expanded) : []), [parsed.ok, value, expanded])
  const indexByPath = useMemo(() => new Map(rows.map((r, i) => [r.path, i])), [rows])

  const barHeight = 44
  const viewHeight = height - barHeight
  const activeIndex = Math.min(active, Math.max(rows.length - 1, 0))
  const activeRow: TreeRow | undefined = rows[activeIndex]

  if (!parsed.ok) {
    return (
      <div style={{ height }} className="overflow-auto p-4 text-sm text-muted" role="status">
        {json.trim() ? parsed.error : (source?.empty ?? "Enter or load JSON in the input to see it as a tree.")}
      </div>
    )
  }

  const toggle = (row: TreeRow, open = !row.expanded) => {
    if (row.count === 0) return
    setExpanded((prev) => {
      const next = new Set(prev)
      if (open) next.add(row.path)
      else next.delete(row.path)
      return next
    })
  }

  const copyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path)
      notify("success", `Copied path ${path}`)
    } catch {
      notify("error", `Your browser blocked clipboard access. The path is ${path}`)
    }
  }

  /* Move the selection and keep it in view */
  const select = (index: number) => {
    const i = Math.max(0, Math.min(rows.length - 1, index))
    setActive(i)
    const el = scroller.current
    if (!el) return
    const top = i * ROW_HEIGHT
    if (top < el.scrollTop) el.scrollTop = top
    else if (top + ROW_HEIGHT > el.scrollTop + viewHeight) el.scrollTop = top + ROW_HEIGHT - viewHeight
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!activeRow) return
    const page = Math.max(1, Math.floor(viewHeight / ROW_HEIGHT) - 1)
    const keys: Record<string, () => void> = {
      ArrowDown: () => select(activeIndex + 1),
      ArrowUp: () => select(activeIndex - 1),
      Home: () => select(0),
      End: () => select(rows.length - 1),
      PageDown: () => select(activeIndex + page),
      PageUp: () => select(activeIndex - page),
      ArrowRight: () => {
        if (activeRow.count > 0 && !activeRow.expanded) toggle(activeRow, true)
        else if (activeRow.expanded) select(activeIndex + 1)
      },
      ArrowLeft: () => {
        if (activeRow.expanded) toggle(activeRow, false)
        else if (activeRow.parentPath) select(indexByPath.get(activeRow.parentPath) ?? 0)
      },
      Enter: () => void copyPath(activeRow.path),
    }
    const action = keys[e.key]
    if (action) {
      e.preventDefault()
      action()
    }
  }

  const expandAll = () => {
    const { paths, complete } = expandAllPaths(value)
    // Keep nodes the user already opened; add every level that fits
    setExpanded((prev) => new Set([ROOT_PATH, ...prev, ...paths]))
    notify(
      "info",
      complete ? "Expanded every node." : "Expanded as many levels as fit in 20,000 rows. Expand deeper nodes one at a time.",
    )
  }

  const collapseAll = () => {
    setExpanded(new Set([ROOT_PATH]))
    select(0)
  }

  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN)
  const last = Math.min(rows.length, Math.ceil((scrollTop + viewHeight) / ROW_HEIGHT) + OVERSCAN)
  const rowId = (i: number) => `${treeId}-row-${i}`

  return (
    <div style={{ height }} className="flex flex-col">
      <div
        ref={scroller}
        role="tree"
        tabIndex={0}
        aria-label={source?.label ?? "JSON tree"}
        aria-activedescendant={activeRow ? rowId(activeIndex) : undefined}
        onKeyDown={onKeyDown}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        style={{ height: viewHeight }}
        className="relative overflow-auto font-mono text-sm focus-visible:outline-offset-[-2px]"
      >
        <div style={{ height: rows.length * ROW_HEIGHT }} className="relative min-w-full">
          {rows.slice(first, last).map((row, offset) => {
            const i = first + offset
            const selected = i === activeIndex
            return (
              <div
                key={row.path}
                id={rowId(i)}
                role="treeitem"
                aria-level={row.depth + 1}
                aria-expanded={row.count > 0 ? row.expanded : undefined}
                aria-selected={selected}
                title={`${row.path} (click to copy)`}
                onClick={() => {
                  setActive(i)
                  void copyPath(row.path)
                }}
                style={{ top: i * ROW_HEIGHT, height: ROW_HEIGHT, paddingLeft: 8 + row.depth * INDENT }}
                className={`absolute left-0 flex w-full min-w-max cursor-pointer items-center gap-1 whitespace-nowrap pr-3 hover:bg-surface ${
                  selected ? "bg-surface ring-1 ring-inset ring-ring" : ""
                }`}
              >
                {row.count > 0 ? (
                  <span
                    aria-hidden="true"
                    onClick={(e) => {
                      e.stopPropagation()
                      setActive(i)
                      toggle(row)
                    }}
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted hover:bg-border hover:text-foreground"
                  >
                    {row.expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </span>
                ) : (
                  <span className="inline-block w-5 shrink-0" aria-hidden="true" />
                )}
                {row.label !== null && (
                  <span className={row.isIndex ? "text-muted" : "font-medium text-foreground"}>
                    {row.isIndex ? row.label : JSON.stringify(row.label)}
                    <span className="text-muted">:</span>
                  </span>
                )}
                <span className={valueClass(row)}>{valuePreview(row)}</span>
                {row.count > 0 && <span className="sr-only">{countLabel(row)}</span>}
              </div>
            )
          })}
        </div>
      </div>

      <div style={{ height: barHeight }} className="flex items-center gap-2 border-t border-border bg-surface px-2">
        <code className="min-w-0 flex-1 truncate text-xs text-foreground" aria-label="Selected path">
          {activeRow?.path ?? ROOT_PATH}
        </code>
        <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={() => activeRow && copyPath(activeRow.path)}>
          <span className="sr-only sm:not-sr-only">Copy path</span>
        </Button>
        <Button size="sm" variant="ghost" onClick={expandAll}>
          Expand all
        </Button>
        <Button size="sm" variant="ghost" onClick={collapseAll}>
          Collapse
        </Button>
      </div>
    </div>
  )
}

function valueClass(row: TreeRow): string {
  switch (row.type) {
    case "string":
      return "text-success"
    case "number":
      return "text-primary"
    case "boolean":
    case "null":
      return "text-warning"
    default:
      return "text-muted"
  }
}
