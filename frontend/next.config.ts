import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@naro/sdk"],
  async redirects() {
    // old slugs -> standalone names; dropped products go home (308, permanent)
    const to = (from: string, dest: string) => ({ source: `/products/${from}`, destination: dest, permanent: true });
    return [to("mining", "/products/ovoo"), to("surveillance", "/products/sakhius"), ...["traffic", "emergency", "border", "nuur", "khiimori", "gol", "ortoo"].map((f) => to(f, "/"))];
  },
  turbopack: {
    root: path.join(__dirname, ".."), // the file: dep @naro/sdk lives in ../sdk
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
