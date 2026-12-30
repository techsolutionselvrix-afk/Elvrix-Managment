import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  // Lets the browser tests build alongside a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};
export default config;
