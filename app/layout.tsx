import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Fraunces, Recursive, Shantell_Sans } from "next/font/google";
import localFont from "next/font/local";
import { ACCESS_BOOT } from "@/lib/access/boot";
import { OLD_BROWSER_CHECK } from "@/lib/browser/old";
import "./globals.css";

// Gloam's voice for younger age styles. BNCE (bounce) lets its handwriting change with mood.
const shantell = Shantell_Sans({
  variable: "--font-shantell",
  subsets: ["latin"],
  axes: ["BNCE", "INFM"],
});

// Gloam's voice for high school: dry and deadpan, but a person talking, not a terminal.
// Its CASL (casual) and slnt axes shift with Gloam's mood: upright and neat when unimpressed, loose when thrilled.
const recursive = Recursive({
  variable: "--font-recursive",
  subsets: ["latin"],
  axes: ["CASL", "slnt"],
});

// Everything students read and type, at every age.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
});

// Big titles and display text: a characterful variable serif with optical sizing, gorgeous large on the dark
// theme. latin-ext so French accents (é è ê ç à â î ô û ë ï ü œ…) render in the real face, not a fallback.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz", "SOFT"],
});

// "Easier reading" in Ways to play (OFL licence). Not preloaded: it's only downloaded by students who pick it.
const dyslexic = localFont({
  variable: "--font-dyslexic",
  preload: false,
  display: "swap",
  src: [
    { path: "../node_modules/@fontsource/opendyslexic/files/opendyslexic-latin-400-normal.woff2", weight: "400" },
    { path: "../node_modules/@fontsource/opendyslexic/files/opendyslexic-latin-700-normal.woff2", weight: "700" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.protegedu.com"),
  title: "Protégé",
  description: "Teach Gloam something it doesn't get yet.",
  // the raster favicons (built from site/img/mark.svg) so Google + browsers show the Protégé mark, not a globe.
  // The marketing homepage (scripts/site.ts) declares its own; this covers the app routes. app/icon.svg adds the SVG.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/img/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/img/apple-touch-icon.png",
  },
  // so a shared/pasted link shows a painted card instead of a dead text-only preview
  openGraph: {
    title: "Protégé — the student is the teacher",
    description: "Students teach a confused little creature, Gloam, the thing it doesn't get yet. Zero grading, a clear picture of every student.",
    siteName: "Protégé",
    type: "website",
    images: [{ url: "/img/valley.webp", alt: "Gloam's painted valley at night" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Protégé — the student is the teacher",
    description: "Students teach a confused little creature, Gloam, the thing it doesn't get yet.",
    images: ["/img/valley.webp"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0d1613",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${shantell.variable} ${recursive.variable} ${atkinson.variable} ${fraunces.variable} ${dyslexic.variable}`} suppressHydrationWarning>
      <head>
        {/* the student's bigger text, contrast and reading settings, before the first paint (lib/access) */}
        <script dangerouslySetInnerHTML={{ __html: ACCESS_BOOT }} />
        {/* a browser too old to run Protégé says so, instead of showing a dark page (lib/browser/old.ts) */}
        <script dangerouslySetInnerHTML={{ __html: OLD_BROWSER_CHECK }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
