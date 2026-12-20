/// <reference types="vitest" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' } },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        // Keep the framework and form libraries in stable vendor chunks. Routes stay eagerly
        // imported (the tests render synchronously), so this is splitting, not lazy loading.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          data: ['@tanstack/react-query', 'zustand'],
          forms: ['react-hook-form', 'zod', '@hookform/resolvers'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    css: false,
    // Several browser-like suites run in parallel; give each enough time on a busy machine.
    testTimeout: 15000,
    hookTimeout: 15000,
  },
})
