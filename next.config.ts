import type { NextConfig } from "next";

// TEMPORARY DEV LOGIN - REMOVE
if (
  process.env.NODE_ENV === "production" &&
  process.env.ENABLE_DEV_PASSWORD_LOGIN === "true"
) {
  throw new Error(
    "ENABLE_DEV_PASSWORD_LOGIN must not be true in production builds."
  );
}

const nextConfig: NextConfig = {
  /* config options here */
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
