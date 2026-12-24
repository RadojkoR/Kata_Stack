import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Express zadaci: pravi Express radi u browseru, a Node moduli za mrežu i fajlove imaju male zamene.
    resolveAlias: {
      "express-shim-http": "./lib/runner/express/shims/http.ts",
      "express-shim-net": "./lib/runner/express/shims/net.ts",
      "express-shim-empty": "./lib/runner/express/shims/empty.js",
    },
    rules: {
      "**/node_modules/{express,router,body-parser,raw-body,on-finished,send,etag}/**/*.js": {
        condition: "browser",
        loaders: ["./lib/runner/express/shims/loader.cjs"],
        as: "*.js",
      },
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
