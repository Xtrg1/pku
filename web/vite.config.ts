import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

/** Makes `npm run preview` behave like the host, so that tests meet the same security rules and redirect. */
function likeTheHost(): Plugin {
  return {
    name: 'like-the-host',
    configurePreviewServer(server) {
      const [everywhere = ''] = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\n(?=\S)/)
      const headers = [...everywhere.matchAll(/^ +([\w-]+): (.+)$/gm)]
      server.middlewares.use((request, response, next) => {
        for (const [, name, value] of headers) if (name && value) response.setHeader(name, value)
        if (!request.url?.startsWith('/index.html')) return next()
        response.writeHead(308, { Location: request.url.replace('index.html', '') }).end()
      })
    },
  }
}

export default defineConfig({
  // Files placed inside the CSS as data: addresses would be blocked by the security rules.
  build: { assetsInlineLimit: 0 },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    tailwindcss(),
    likeTheHost(),
    VitePWA({
      // The person decides when to reload, so an update never interrupts writing.
      registerType: 'prompt',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
      },
      manifest: {
        name: 'Personal Knowledge Universe',
        short_name: 'PKU',
        description: 'Your own knowledge, stored on your own device.',
        display: 'standalone',
        start_url: '/',
        background_color: '#0e0f12',
        theme_color: '#0e0f12',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.{ts,tsx}'], setupFiles: ['src/test/setup.ts'] },
})
