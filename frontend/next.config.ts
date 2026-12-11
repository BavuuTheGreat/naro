import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    // old product slugs -> new standalone names (308, permanent)
    return Object.entries({ mining: "ovoo", surveillance: "sakhius", traffic: "gol", emergency: "khiimori", border: "ortoo" }).map(([from, to]) => ({ source: `/products/${from}`, destination: `/products/${to}`, permanent: true }));
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
