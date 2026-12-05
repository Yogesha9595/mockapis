import Link from "next/link"
import { navCategories } from "./navData"

/*
 * Site-wide directory of every working tool, grouped by category, shown just
 * above the footer links. Server component (no client JavaScript), built from
 * liveToolLinks() via navCategories(), so it never links a planned tool.
 */
export default function ToolDirectory() {
  const categories = navCategories()
  if (categories.length === 0) return null

  return (
    <section aria-labelledby="tool-directory-heading" className="border-b border-border">
      <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="tool-directory-heading" className="text-base font-semibold text-foreground">
            All developer tools
          </h2>
          <Link href="/tools" className="text-sm font-medium text-info hover:underline">
            Browse the tools hub →
          </Link>
        </div>

        <div className="mt-6 columns-1 gap-8 sm:columns-2 lg:columns-4">
          {categories.map((c) => (
            <div key={c.id} className="mb-6 break-inside-avoid">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                {c.href ? (
                  <Link href={c.href} className="hover:text-primary">
                    {c.name}
                  </Link>
                ) : (
                  c.name
                )}
              </h3>
              <ul className="mt-2 space-y-1.5 border-l border-border pl-3">
                {c.tools.map((t) => (
                  <li key={t.slug}>
                    <Link href={t.href} className="text-sm text-muted transition-colors hover:text-foreground">
                      {t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
