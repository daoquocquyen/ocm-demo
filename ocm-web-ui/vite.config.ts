import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const localKubeProxyTarget = process.env.K8S_PROXY_TARGET ?? 'http://127.0.0.1:8001'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/k8s-api': {
        target: localKubeProxyTarget,
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/k8s-api/, ''),
      },
    },
  },
})
