import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Mã bản build: web đang mở so với version.json trên máy chủ để biết có bản mới mà tự cập nhật.
const BUILD = String(Date.now())
const version = (): Plugin => ({ name: 'build-version', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }) } })

// base './' để bản build chạy được ở cả tên miền gốc lẫn thư mục con.
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(BUILD) }, plugins: [react(), tailwindcss(), version()], build: { chunkSizeWarningLimit: 700 } })
