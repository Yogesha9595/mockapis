import "./globals.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE, HOME_TITLE, SITE_DESCRIPTION } from "@/lib/site";
import { googleTagsBootstrapScript, gaConfigScript, gaMeasurementId } from "@/lib/analytics";
import { SHARE_CAPTURE_SCRIPT } from "@/lib/workbench/share";

/* AdSense publisher ID (lib/ads.ts). The loader is added site-wide here; ad units are placed per page (see lib/ads.ts). */
import { ADSENSE_CLIENT } from "@/lib/ads";

/* GA4 ID from NEXT_PUBLIC_GA_ID; null unless set, valid, and a production build */
const GA_ID = gaMeasurementId();

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  preload: true,
  variable: "--font-inter", // consumed by --font-sans in app/globals.css
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: HOME_TITLE,
    template: `%s | ${SITE_NAME}`,
  },

  description: SITE_DESCRIPTION,

  authors: [{ name: `${SITE_NAME} Team` }],
  creator: SITE_NAME,
  publisher: SITE_NAME,

  // NOTE: no `alternates.canonical` or `openGraph.url` here on purpose.
  // Values set in the root layout are inherited by every page that doesn't
  // override them, which previously made every page canonicalize to "/".
  // Pages declare their own canonical via `pageMetadata()` in lib/site.ts.

  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: DEFAULT_OG_IMAGE, alt: SITE_NAME }],
  },

  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#f9fafb", // matches --background (light is the default theme)
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* SHARE LINKS: must run first. Moves a tool share link's #s=… (the shared input) out of the
            address bar before the Google scripts below can read location.href. See lib/workbench/share.ts. */}
        <script id="share-capture" dangerouslySetInnerHTML={{ __html: SHARE_CAPTURE_SCRIPT }} />

        {/* GOOGLE ADSENSE account verification (with public/ads.txt) */}
        <meta name="google-adsense-account" content={ADSENSE_CLIENT} />

        {/* CONSENT MODE DEFAULTS, then the AdSense loader — in that order, guaranteed.
            Denied in the EEA, UK and Switzerland; granted elsewhere.
            (A plain async <script> would be hoisted above this by React; see lib/analytics.ts.) */}
        <script id="google-tags-bootstrap" dangerouslySetInnerHTML={{ __html: googleTagsBootstrapScript(ADSENSE_CLIENT) }} />

        {/* THEME INIT (runs before paint, no flicker). Light is the default;
            dark applies only when the visitor chose it with the toggle.
            Keep in sync with components/ThemeToggle.tsx. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}})();`,
          }}
        />
      </head>

      <body
        className={`${inter.className} ${inter.variable} min-h-screen flex flex-col bg-background text-foreground antialiased overflow-x-hidden`}
      >
        {/* HEADER */}
        <Header />

        {/* MAIN */}
        <main id="main-content" tabIndex={-1} className="flex-grow w-full focus:outline-none max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20">
          {children}
        </main>

        {/* FOOTER */}
        <Footer />

        {/* GOOGLE ANALYTICS 4 (production builds with NEXT_PUBLIC_GA_ID only) */}
        {GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="ga4-config" strategy="afterInteractive">
              {gaConfigScript(GA_ID)}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}