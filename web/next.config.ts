import type { NextConfig } from "next";

// Every page reads live campaign data that the team (or the copilot) can change
// at any time, so we render dynamically instead of using Cache Components.
const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  // "Restore demo plan data" reads this SQL file at runtime.
  outputFileTracingIncludes: { "/**": ["./db/app_seed.sql"] },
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
