import { fileURLToPath, URL } from 'node:url'

import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const apiProxyTarget = env.API_PROXY_TARGET || 'http://127.0.0.1:8000'

  const proxy = {
    '/api': {
      target: apiProxyTarget,
      changeOrigin: true,
    },

    '/sanctum': {
      target: apiProxyTarget,
      changeOrigin: true,
    },

    '/auth/google': {
      target: apiProxyTarget,
      changeOrigin: true,
    },
  }

  return {
    plugins: [react(), tailwindcss()],

    build: { manifest: true },

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy,
    },

    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
      proxy,
    },

    test: {
      environment: 'jsdom',
      globals: false,
      setupFiles: ['./src/test/setup.ts'],

      include: ['src/**/*.{test,spec}.{ts,tsx}'],

      clearMocks: true,
      restoreMocks: true,

      coverage: {
        provider: 'v8',
        reporter: ['text', 'html', 'lcov'],
        reportsDirectory: './coverage',

        include: ['src/**/*.{ts,tsx}'],

        exclude: ['src/**/*.d.ts', 'src/**/*.{test,spec}.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      },
    },
  }
})
