import { renderToStaticMarkup } from "react-dom/server";
import { HtmlContext } from "next/dist/shared/lib/html-context.shared-runtime";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  boardColorsInitScript,
  darkColors,
  lightColors,
  themeInitScript,
} from "@/theme";
import { oklchToHex } from "@/theme/tokens";

const context = {
  buildManifest: {
    devFiles: [],
    polyfillFiles: [],
    lowPriorityFiles: [],
    rootMainFiles: [],
    pages: { "/_app": [] },
  },
  docComponentsRendered: {},
  dangerousAsPath: "/",
  assetPrefix: "",
  headTags: [],
  inAmpMode: false,
  hybridAmp: false,
  isDevelopment: false,
  dynamicImports: [],
  ampPath: "",
  canonicalBase: "",
  scriptLoader: {},
  nextScriptWorkers: false,
  unstable_runtimeJS: true,
  unstable_JsPreload: true,
  disableOptimizedLoading: false,
  crossOrigin: undefined,
  largePageDataBytes: undefined,
  nextFontManifest: undefined,
  hasConcurrentFeatures: true,
  optimizeCss: false,
  optimizeFonts: false,
  nextConfigOutput: "export",
  runtimeConfig: {},
  __NEXT_DATA__: { page: "/", query: {}, buildId: "x", props: {} },
};

const render = async (): Promise<string> => {
  const { default: Document } = await import("@/pages/_document");
  return renderToStaticMarkup(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <HtmlContext.Provider value={context as any}>
      <Document />
    </HtmlContext.Provider>
  );
};

const head = (html: string) =>
  html.slice(html.indexOf("<head>"), html.indexOf("</head>"));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("_document", () => {
  it("sets lang and the overflow class on html and body", async () => {
    const html = await render();
    expect(html).toMatch(/<html[^>]*lang="en"/);
    expect(html).toMatch(/<html[^>]*class="overflow-x-clip"/);
    expect(html).toMatch(/<body[^>]*class="overflow-x-clip"/);
  });

  it("declares the init script first in the head, as the two scripts joined", async () => {
    const { default: Document } = await import("@/pages/_document");
    const tree = Document() as ReactElement<{
      children: ReactElement<{ children: ReactElement[] }>[];
    }>;
    const headEl = tree.props.children[0];
    const first = headEl.props.children[0] as ReactElement<{
      dangerouslySetInnerHTML: { __html: string };
    }>;
    expect(first.type).toBe("script");
    expect(first.props.dangerouslySetInnerHTML.__html).toBe(
      themeInitScript + boardColorsInitScript
    );
    expect(first.props).not.toHaveProperty("defer");
    expect(first.props).not.toHaveProperty("src");
    // and the exported head holds it inline
    const html = await render();
    expect(head(html)).toContain(
      `<script>${themeInitScript + boardColorsInitScript}</script>`
    );
  });

  it("lists the head entries in order", async () => {
    const h = head(await render());
    const order = [
      'href="/favicon.svg"',
      'href="/favicon.ico"',
      'href="/apple-touch-icon.png"',
      'href="/site.webmanifest"',
      'media="(prefers-color-scheme: dark)"',
      'media="(prefers-color-scheme: light)"',
      'name="color-scheme"',
      'name="description"',
    ];
    let at = -1;
    for (const needle of order) {
      const i = h.indexOf(needle, at + 1);
      expect(i, needle).toBeGreaterThan(at);
      at = i;
    }
    expect(h).toContain('content="light dark"');
    expect(h).toContain(
      'content="Open Chess: a private, ad-free chess training room that runs entirely in your browser."'
    );
    expect(h).toMatch(/sizes="32x32"/);
    expect(h).toMatch(/sizes="180x180"/);
  });

  it("derives theme-color from the paper tokens", async () => {
    const h = head(await render());
    expect(h).toContain(`content="${oklchToHex(darkColors.paper)}"`);
    expect(h).toContain(`content="${oklchToHex(lightColors.paper)}"`);
  });

  it("applies the base path to the four file links", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/sub");
    vi.resetModules();
    const h = head(await render());
    for (const f of [
      "/favicon.svg",
      "/favicon.ico",
      "/apple-touch-icon.png",
      "/site.webmanifest",
    ]) {
      expect(h).toContain(`href="/sub${f}"`);
    }
  });

  it("has no absolute URL by default and no canonical link", async () => {
    const html = await render();
    expect(html).not.toMatch(/https?:/);
    expect(html).not.toMatch(/rel="canonical"/);
  });

  it("declares the share card with a relative image by default", async () => {
    const h = head(await render());
    expect(h).toContain('property="og:type" content="website"');
    expect(h).toContain('property="og:title" content="Open Chess"');
    expect(h).toContain('property="og:description"');
    expect(h).toContain('property="og:image" content="/og-image.png"');
    expect(h).toContain('name="twitter:card" content="summary_large_image"');
  });

  it("makes the share image absolute from NEXT_PUBLIC_SITE_URL and the base path", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/");
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/sub");
    vi.resetModules();
    const h = head(await render());
    expect(h).toContain(
      'property="og:image" content="https://example.com/sub/og-image.png"'
    );
    expect(h).toContain(
      'name="twitter:image" content="https://example.com/sub/og-image.png"'
    );
  });
});
