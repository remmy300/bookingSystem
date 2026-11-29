import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only: without this, opening the site via 127.0.0.1 loads the page but its scripts are blocked,
  // so nothing responds to clicks. For a phone on your Wi-Fi, add your PC's IP here too.
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
