import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Set by the Dockerfile only: `next start` does not support standalone output.
  output: process.env.NEXT_STANDALONE === "true" ? "standalone" : undefined,
  // FSD: src/pages is a Feature-Sliced Design layer (page components), NOT the
  // Next.js Pages Router. Restricting pageExtensions to *.page.* means only
  // files explicitly named as routes become Pages Router routes — FSD slice
  // index.ts files are ignored by the router. App Router lives in src/app.
  pageExtensions: ["page.tsx", "page.ts", "route.tsx", "route.ts"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
