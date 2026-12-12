import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    // old slugs -> standalone names; dropped products go home (308, permanent)
    const to = (from: string, dest: string) => ({ source: `/products/${from}`, destination: dest, permanent: true });
    return [to("mining", "/products/ovoo"), to("surveillance", "/products/sakhius"), ...["traffic", "emergency", "border", "nuur", "khiimori", "gol", "ortoo"].map((f) => to(f, "/"))];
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
