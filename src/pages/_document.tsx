import { Html, Head, Main, NextScript } from "next/document";
import { assetPath } from "@/lib/assetPath";
import {
  boardColorsInitScript,
  darkColors,
  lightColors,
  themeInitScript,
} from "@/theme";
import { oklchToHex } from "@/theme/tokens";

const initScript = themeInitScript + boardColorsInitScript;

const TITLE = "Open Chess";
const DESCRIPTION =
  "Open Chess: a private, ad-free chess training room that runs entirely in your browser.";
// Crawlers need an absolute image URL: NEXT_PUBLIC_SITE_URL (build time,
// optional) is its origin; without it the URL stays relative.
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
const ogImage = siteUrl + assetPath("/og-image.png");

export default function Document() {
  return (
    <Html lang="en" className="overflow-x-clip">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: initScript }} />
        <link
          rel="icon"
          href={assetPath("/favicon.svg")}
          type="image/svg+xml"
        />
        <link
          rel="icon"
          href={assetPath("/favicon.ico")}
          type="image/x-icon"
          sizes="32x32"
        />
        <link
          rel="apple-touch-icon"
          href={assetPath("/apple-touch-icon.png")}
          sizes="180x180"
        />
        <link rel="manifest" href={assetPath("/site.webmanifest")} />
        <meta
          name="theme-color"
          media="(prefers-color-scheme: dark)"
          content={oklchToHex(darkColors.paper)}
        />
        <meta
          name="theme-color"
          media="(prefers-color-scheme: light)"
          content={oklchToHex(lightColors.paper)}
        />
        <meta name="color-scheme" content="light dark" />
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={TITLE} />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:image" content={ogImage} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={TITLE} />
        <meta name="twitter:description" content={DESCRIPTION} />
        <meta name="twitter:image" content={ogImage} />
      </Head>
      <body className="overflow-x-clip">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
