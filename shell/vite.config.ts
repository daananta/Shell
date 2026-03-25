import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";
import topLevelAwait from "vite-plugin-top-level-await";

export default defineConfig({
  build: {
    outDir: "dist",
    rollupOptions: {
      external: ['aptos', '@wallet-standard/core'],
    },
  },
  server: {
    open: true,
  },
  plugins: [
    react(),
    wasm(),
    topLevelAwait()
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./frontend"),
      buffer: 'buffer',
      process: 'process/browser',
      stream: 'stream-browserify',
      util: 'util',
    },
  },
  assetsInclude: ['**/*.wasm'],
  optimizeDeps: {
    exclude: ['@shelby-protocol/sdk', '@shelby-protocol/clay-codes', '@shelby-protocol/reed-solomon'],
    esbuildOptions: {
      define: {
        global: 'globalThis',
      },
    },
  },
});
