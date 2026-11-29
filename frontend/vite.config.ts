import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react({
      // Enable React compiler for automatic optimization
      babel: {
        plugins: [
          ['babel-plugin-react-compiler', { target: '18' }]
        ].filter(Boolean)
      }
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'AI Finance Tracker',
        short_name: 'FinanceAI',
        description: 'AI-powered personal finance tracker for Pakistan — track expenses, predict spending, build wealth.',
        theme_color: '#070e1a',
        background_color: '#070e1a',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
        categories: ['finance', 'productivity'],
        screenshots: [],
      },
      workbox: {
        navigateFallback: null,
        globPatterns: ['**/*.{js,css,ico,png,svg,woff2,webp,avif}'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*vercel\.app\/api\//,
            handler: 'NetworkOnly',
          },
          // Cache fonts
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
          // Cache Google Fonts CSS
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          // Heavy libraries - separate chunks for parallel loading
          if (id.includes('recharts') || id.includes('recharts-scale')) {
            return 'charts'
          }
          if (id.includes('framer-motion')) {
            return 'motion'
          }
          if (id.includes('firebase/auth')) {
            return 'firebase-auth'
          }
          if (id.includes('firebase/firestore')) {
            return 'firebase-firestore'
          }
          if (id.includes('firebase/app') || id.includes('firebase/')) {
            return 'firebase-core'
          }

          // Node modules - split by package
          if (id.includes('node_modules')) {
            if (id.includes('react-router-dom')) return 'router-core'
            if (id.includes('@tanstack/react-query')) return 'query'
            if (id.includes('lucide-react')) return 'lucide'
            if (id.includes('zustand')) return 'zustand'
            if (id.includes('axios')) return 'axios'
            if (id.includes('date-fns')) return 'date-fns'
            if (id.includes('react-hook-form')) return 'react-hook-form'
            if (id.includes('react-hot-toast')) return 'react-hot-toast'
            if (id.includes('react-icons')) return 'react-icons'
            // Firebase sub-packages
            if (id.includes('@firebase/auth') || id.includes('firebase/auth')) return 'firebase-auth'
            if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) return 'firebase-firestore'
            if (id.includes('@firebase/app') || id.includes('firebase/app')) return 'firebase-core'
            if (id.includes('@firebase/') || id.includes('firebase/')) return 'firebase-vendor'
            // Split remaining vendor by size heuristics
            if (id.includes('core-js') || id.includes('regenerator-runtime')) return 'polyfills'
            // Everything else from node_modules
            return 'vendor'
          }
        },
        // Use content-based hashing for better caching
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
        // Smaller chunks for better parallel loading on mobile
        experimentalMinChunkSize: 20000,
      },
    },
    chunkSizeWarningLimit: 250,
    minify: 'esbuild',
    esbuildOptions: {
      target: 'es2022',
      legalComments: 'none',
    },
    cssCodeSplit: true,
    cssMinify: 'lightningcss',
    modulePreload: {
      polyfill: false,
    },
    sourcemap: false,
    reportCompressedSize: true,
    esbuild: {
      drop: ['console', 'debugger'],
      legalComments: 'none',
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  // Optimize deps for faster dev startup
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      '@tanstack/react-query',
      'zustand',
      'axios',
      'date-fns',
      'lucide-react',
      'react-hot-toast',
      'react-hook-form',
    ],
    exclude: ['framer-motion', 'recharts'],
  },
})
