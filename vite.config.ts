import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative addresses: the build works at the root of a domain or inside a
  // folder, such as GitHub Pages' /JSB/, even if the repository is renamed.
  base: './',
  plugins: [react()],
})
