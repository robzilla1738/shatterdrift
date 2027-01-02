import { defineConfig } from 'vite'
// Everything is fetched by relative path, so the built folder runs from any address.
export default defineConfig({ base: './', build: { target: 'es2023', assetsInlineLimit: 0, chunkSizeWarningLimit: 4000 }, test: { include: ['tests/**/*.test.ts'] } } as any)
