const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Prefixes a public asset URL with the deployment base path, so the app also
// works when it is served from a sub-path such as GitHub Pages.
export const assetPath = (path: string): string =>
  `${basePath}${path.startsWith("/") ? path : `/${path}`}`;
