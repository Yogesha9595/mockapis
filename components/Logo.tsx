import { cn } from "@/lib/cn"

/**
 * DevUtilities Lab logo: the "</>" mark on a rounded square in the theme's
 * primary colour, plus the wordmark. Inline SVG, so it stays crisp and follows
 * the light/dark theme (the PNG icon is black and disappears on a dark header).
 */
export default function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0 text-primary" aria-hidden="true" focusable="false">
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <path
          d="M11.5 11 7 16l4.5 5M20.5 11 25 16l-4.5 5M17.6 9.5l-3.2 13"
          fill="none"
          stroke="var(--primary-foreground)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-xl font-bold tracking-tight text-foreground">
        Dev<span className="text-primary">Utilities</span> <span className="font-semibold text-muted">Lab</span>
      </span>
    </span>
  )
}
