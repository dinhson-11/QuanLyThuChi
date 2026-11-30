import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Build thẳng vào thư mục static của Spring Boot để đóng gói thành một jar.
    // outDir nằm ngoài root của Vite nên phải bật emptyOutDir một cách tường minh.
    outDir: '../backend/src/main/resources/static',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
    // Spies (window.confirm, console.error, ...) are put back before every test, so one that fails mid-way cannot leak.
    restoreMocks: true,
  },
})
