import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { marketMock } from './tools/market-mock/plugin.ts'
import type { Scenario } from './tools/market-mock/data.ts'

export default defineConfig(({ command, mode }) => {
  const scenarios: Record<string, Scenario> = {
    mock: 'normal',
    'mock-single': 'single',
    'mock-empty': 'empty',
    'mock-gaps': 'gaps',
  }
  const scenario = scenarios[mode]
  if (scenario && command !== 'serve')
    throw new Error('Mock mode is development-only')
  return {
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    plugins: [
      ...(scenario ? [marketMock(scenario)] : []),
      vue(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['pwa/*.png'],
        manifest: {
          id: '/',
          name: "I'm Hear — 듣고 읽는 투자",
          short_name: "I'm Hear",
          description: '나에게 편한 방식으로 듣고 읽는 투자',
          lang: 'ko',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#F7F9FC',
          theme_color: '#1D4ED8',
          icons: [
            {
              src: '/pwa/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: 'imhear',
          globPatterns: [
            '**/*.{js,css,html,woff2,webp}',
            'pwa/*.png',
            'assets/illustrations/*-64.png',
            'assets/illustrations/mode-*-384.png',
          ],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: '/index.html',
          // Only explicit UI queries may use the shell; unknown/auth parameters stay network-only.
          navigateFallbackAllowlist: [
            /^[^?]*$/,
            /^\/agent\?voice=1$/,
            /^\/news\?symbol=[0-9A-Z]{6}(?:&type=(?:news|disclosures))?$/,
          ],
          navigateFallbackDenylist: [
            /^\/api(?:\/|$)/,
            /^\/auth\/confirm(?:\/|$)/,
            /^\/(?:oauth2|webauthn)(?:\/|$)/,
            /^\/login\/(?:oauth2|webauthn)(?:\/|$)/,
          ],
          ignoreURLParametersMatching: [],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          // Only build-time static assets are cached. No API/runtime cache or write queue.
          runtimeCaching: [],
        },
        devOptions: { enabled: false },
      }),
    ],
    server: {
      port: scenario ? 5174 : 5173,
      strictPort: true,
      proxy: scenario
        ? undefined
        : {
            ...(command === 'serve' && mode === 'recording'
              ? {
                  '/api/capture/': {
                    target: 'http://127.0.0.1:8185',
                    changeOrigin: true,
                  },
                  '/api/v1/market/stocks': {
                    target: 'http://127.0.0.1:8185',
                    changeOrigin: true,
                  },
                }
              : {}),
            '/api/': {
              target: process.env.MARKET_API_TARGET || 'http://127.0.0.1:8080',
              changeOrigin: true,
            },
          },
    },
    test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'] },
  }
})
