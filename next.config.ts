import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The live AI route reads its prompts and the policy from disk at request time.
  outputFileTracingIncludes: {
    "/api/analyze": ["./prompts/*.txt", "./data/policy.md", "./data/orders.json"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
