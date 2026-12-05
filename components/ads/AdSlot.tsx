"use client"

import { useEffect, useRef } from "react"
import { ADSENSE_CLIENT, type AdPlacement } from "@/lib/ads"

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

type Props = AdPlacement & {
  /** Show a labelled placeholder instead of a real ad (decided on the server, see adPreviewEnabled) */
  preview?: boolean
  /** Name shown in the placeholder, e.g. "articleEnd" */
  name: string
  className?: string
}

/**
 * One AdSense ad unit with an "Advertisement" label.
 *
 * - Renders nothing when the unit has no slot ID (and preview is off), so no empty boxes reach production.
 * - Reserves its height before loading to limit layout shift; if AdSense has no ad to show
 *   (data-ad-status="unfilled"), CSS in globals.css collapses the whole block.
 * - The AdSense loader itself is added once per page in app/layout.tsx, after consent defaults.
 */
export default function AdSlot({ slot, format, minHeight, preview = false, name, className = "" }: Props) {
  const ref = useRef<HTMLModElement>(null)

  useEffect(() => {
    const ins = ref.current
    // Push once per element (React development mode runs effects twice)
    if (!slot || preview || !ins || ins.getAttribute("data-adsbygoogle-status")) return
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      // Ad blockers and failed loads must never break the page
    }
  }, [slot, preview])

  if (!slot && !preview) return null

  return (
    <aside aria-label="Advertisement" className={`ad-slot my-10 ${className}`}>
      <p className="mb-1 text-center text-[11px] uppercase tracking-wider text-muted">Advertisement</p>
      {preview ? (
        <div
          style={{ minHeight }}
          className="flex items-center justify-center rounded-lg border-2 border-dashed border-border bg-surface text-center text-xs text-muted"
        >
          Ad placement: {name} ({format}){slot ? "" : ", no slot ID yet"}
        </div>
      ) : (
        <div style={{ minHeight }}>
          <ins
            ref={ref}
            className="adsbygoogle"
            style={{ display: "block", textAlign: format === "in-article" ? "center" : undefined }}
            data-ad-client={ADSENSE_CLIENT}
            data-ad-slot={slot}
            {...(format === "in-article"
              ? { "data-ad-layout": "in-article", "data-ad-format": "fluid" }
              : { "data-ad-format": "auto", "data-full-width-responsive": "true" })}
          />
        </div>
      )}
    </aside>
  )
}
