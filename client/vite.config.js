import dns from 'node:dns'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Serve localhost over IPv4. Otherwise Node may pick IPv6 only, which Cypress can't reach
dns.setDefaultResultOrder('ipv4first')

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    commonjsOptions: {
      include: [/node_modules/]
    },
    rollupOptions: {
      output: {
        manualChunks: undefined,
        entryFileNames: 'assets/[name].[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash].[ext]'
      }
    }
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router',
      'react-router-dom'
    ]
  },
  base: '/'
})
