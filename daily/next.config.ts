import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // This app lives in a subfolder of another project; keep it self-contained.
  turbopack: { root: path.resolve(".") },
  outputFileTracingRoot: path.resolve("."),
  env: {
    NEXT_PUBLIC_INCLUDE_DRAFTS: process.env.INCLUDE_DRAFTS === "1" ? "1" : "0",
  },
};

export default config;
