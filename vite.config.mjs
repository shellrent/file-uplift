import { defineConfig } from 'vite'
import mockUpload from './examples/mock-upload.mjs'

export default defineConfig({
  server: { host: '127.0.0.1' },
  // Simulated upload routes for the examples and the comparison page.
  plugins: [mockUpload()]
})
