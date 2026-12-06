import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { navCategories } from "./navData"

/*
 * Site-wide directory of every working tool, grouped by category, shown at the
 * top of the footer. Server component (no client JavaScript), built from
 * liveToolLinks() via navCategories(), so it never links a planned tool.
 *
 * Phones get a compact grid of category links; from `sm` up every tool is
 * listed, in 2 to 6 columns.
 */
export default function ToolDirectory() {
  const categories = navCategories()
  if (categories.length === 0) return null
  const total = categories.reduce((n, c) => n + c.tools.length, 0)

  return (
    <section aria-labelledby="tool-directory-heading" className="border-b border-foreground/10">
      <div className="mx-auto w-full max-w-[1920px] px-4 py-12 sm:px-6 lg:px-10 xl:px-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="tool-directory-heading" className="text-lg font-semibold tracking-tight text-foreground">
              All developer tools
            </h2>
            <p className="mt-1 text-sm text-muted">{total} free tools in {categories.length} categories, all running in your browser.</p>
          </div>
          <Link href="/tools" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Browse the tools hub <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Phones: one link per category */}
        <ul className="mt-6 grid grid-cols-2 gap-2 sm:hidden">
          {categories.map((c) => {
            const href = c.href ?? c.tools[0].href
            return (
              <li key={c.id}>
                <Link
                  href={href}
                  className="flex h-full flex-col rounded-control border border-foreground/10 bg-background px-3 py-2.5 text-sm font-medium text-foreground hover:border-primary hover:text-primary"
                >
                  {c.name}
                  <span className="text-xs font-normal text-muted">{c.tools.length} {c.tools.length === 1 ? "tool" : "tools"}</span>
                </Link>
              </li>
            )
          })}
        </ul>

        {/* Larger screens: every tool */}
        <div className="mt-8 hidden gap-x-10 sm:block sm:columns-2 md:columns-3 lg:columns-5 2xl:columns-6">
          {categories.map((c) => (
            <div key={c.id} className="mb-8 break-inside-avoid">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                {c.href ? (
                  <Link href={c.href} className="hover:text-primary">
                    {c.name}
                  </Link>
                ) : (
                  c.name
                )}
                <span className="ml-1.5 font-normal text-muted">{c.tools.length}</span>
              </h3>
              <ul className="mt-3 space-y-2">
                {c.tools.map((t) => (
                  <li key={t.slug}>
                    <Link href={t.href} className="text-sm text-muted transition-colors hover:text-primary">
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
