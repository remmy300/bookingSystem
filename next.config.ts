import path from "node:path";
import type { NextConfig } from "next";

// This folder is the project root. Without saying so, Next walks up the tree and picks up a stray
// package-lock.json in the home folder, then warns that it was "ignored".
const projectRoot = path.resolve(__dirname);

const nextConfig: NextConfig = {
  outputFileTracingRoot: projectRoot,
  // Dev only: without this, opening the site via 127.0.0.1 loads the page but its scripts are blocked,
  // so nothing responds to clicks. For a phone on your Wi-Fi, add your PC's IP here too.
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: projectRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
