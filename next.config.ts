import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The dev badge sits right on top of the cat's mood.
  devIndicators: false,
};

export default nextConfig;
