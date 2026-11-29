import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { uipathCodedApps } from '@uipath/coded-apps-dev/vite'

// UiPath Coded Apps rules (do not change):
// - base './' keeps every asset path relative, so the app works under
//   https://<org>.uipath.host/<your-app>/
// - uipathCodedApps() reads uipath.json and injects the UiPath meta tags
//   during local dev. In production the platform injects them.
export default defineConfig({
  base: './',
  plugins: [react(), uipathCodedApps()],
  optimizeDeps: {
    include: ['@uipath/uipath-typescript'],
  },
})
