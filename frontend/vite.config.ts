import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), VitePWA({
    strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', registerType: 'prompt', injectRegister: null,
    includeAssets: ['brand/*', 'illustrations/*'],
    manifest: { name: 'SITRAP — Trazabilidad', short_name: 'SITRAP', description: 'Cada producto tiene una historia', lang: 'es-PE', start_url: '/', scope: '/', display: 'standalone', theme_color: '#f4f7f3', background_color: '#f4f7f3', icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ] },
    injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] },
  })],
  worker: { format: 'es' },
  // Preserve the browser Host: Django compares it with Origin for CSRF on login.
  server: { proxy: { '/api/v1': { target: loadEnv(mode, process.cwd(), 'VITE_').VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000', changeOrigin: false } } },
  test: { env: { VITE_API_MODE: 'mock' }, globals: true, environment: 'jsdom', setupFiles: ['./src/test/setup.ts'], include: ['src/**/*.test.{ts,tsx}'] },
}))
