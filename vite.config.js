import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const reloadOnEngineChange = {
  name: 'reload-on-engine-change',
  hotUpdate({ file }) {
    if (!file.includes('/src/') || !file.endsWith('.js')) return
    this.environment.hot.send({ type: 'full-reload' })
    return []
  },
}

export default defineConfig({
  plugins: [react(), reloadOnEngineChange],
  base: './',
})
