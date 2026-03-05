import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'robots.txt'],
      manifest: {
        name: 'Swadesi',
        short_name: 'Swadesi',
        description: 'India का अपना platform — हर भारतीय के लिए',
        theme_color: '#f97316',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        lang: 'hi',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /\/api\/data\/mandi\/prices/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'mandi-prices',
              expiration: { maxEntries: 50, maxAgeSeconds: 7200 },
            },
          },
          {
            urlPattern: /\/api\/data\/weather/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'weather',
              expiration: { maxEntries: 20, maxAgeSeconds: 21600 },
            },
          },
          {
            urlPattern: /\/api\/content\/stories/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'stories',
              expiration: { maxEntries: 100, maxAgeSeconds: 1800 },
            },
          },
        ],
      },
      devOptions: { enabled: true },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'utils': ['swr', 'clsx', 'tailwind-merge'],
        },
      },
    },
  },
});
