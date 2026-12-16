import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

const nonEmpty = (value: string | undefined): string | undefined =>
  value ? value : undefined;

export default function config(phase: string): NextConfig {
  const isBuild = phase === PHASE_PRODUCTION_BUILD;
  const result: NextConfig = {
    distDir: nonEmpty(process.env.NEXT_DIST_DIR) ?? ".next",
    trailingSlash: false,
    reactStrictMode: true,
    reactCompiler: true,
    images: { unoptimized: true },
  };

  const basePath = nonEmpty(process.env.NEXT_PUBLIC_BASE_PATH);
  if (basePath) result.basePath = basePath;

  if (isBuild) {
    result.output = "export";
  } else {
    result.headers = async () => [
      {
        source: "/engines/:blob*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          { key: "Age", value: "181921" },
        ],
      },
    ];
  }
  return result;
}
