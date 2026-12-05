/**
 * Google AdSense configuration: single source of truth for the publisher ID,
 * manual ad units and where they go in guides (content/learn).
 *
 * Ad units are created in AdSense (Ads → By ad unit). Paste each unit's
 * data-ad-slot number below. A placement with an empty slot renders nothing in
 * production, so nothing shows until real units exist.
 *
 * Preview: run `npm run dev`, or build with NEXT_PUBLIC_AD_PREVIEW=1, to see
 * labelled placeholders where each ad will appear.
 */

/** AdSense publisher ID (also in public/ads.txt as pub-…) */
export const ADSENSE_CLIENT = "ca-pub-1954376162691867"

export type AdFormat = "in-article" | "display"

export type AdPlacement = {
  /** data-ad-slot from AdSense; "" = not created yet (renders nothing in production) */
  slot: string
  format: AdFormat
  /** Space reserved before the ad loads, to avoid layout shift (px) */
  minHeight: number
}

/**
 * Guide placements. Recommended units in AdSense:
 *  - articleInContent: one "In-article" unit, reused for both in-content positions
 *  - articleEnd: a responsive "Display" unit
 *  - articleSidebar: a responsive "Display" unit (desktop only, about 260 px wide)
 */
export const ARTICLE_ADS = {
  articleInContent: { slot: "", format: "in-article", minHeight: 250 },
  articleEnd: { slot: "", format: "display", minHeight: 280 },
  articleSidebar: { slot: "", format: "display", minHeight: 250 },
} satisfies Record<string, AdPlacement>

export type ArticleAdName = keyof typeof ARTICLE_ADS

/** Show placeholders instead of real ads (local development, or an explicit preview build). */
export function adPreviewEnabled(env: { NODE_ENV?: string; NEXT_PUBLIC_AD_PREVIEW?: string } = process.env): boolean {
  return env.NODE_ENV === "development" || env.NEXT_PUBLIC_AD_PREVIEW === "1"
}

/**
 * In-content ad positions for a guide, as the ids of the `##` headings an ad goes
 * immediately before.
 *
 * Rules (reader first, then revenue):
 *  - Never above the first section: the title, intro and key takeaways are ad-free.
 *  - First ad before the 2nd section, i.e. after the reader has had real content.
 *  - Second ad at about 60% of the sections, only in long guides (7+ sections),
 *    and at least 3 sections after the first, so ads are never close together.
 *  - Short guides (under 4 sections) get no in-content ads, only the end-of-article ad.
 */
export function articleAdPositions(headingIds: string[]): string[] {
  const n = headingIds.length
  if (n < 4) return []
  const first = 1
  const positions = [headingIds[first]]
  if (n >= 7) {
    const second = Math.round(n * 0.6)
    if (second - first >= 3 && second < n) positions.push(headingIds[second])
  }
  return positions
}
