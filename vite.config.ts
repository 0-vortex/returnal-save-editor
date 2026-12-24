import { defineConfig } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages without a custom domain serves this repo under /returnal-save-editor/.
// deploy.yml sets BASE_PATH for that; remove it there once a cname is added.
const base = process.env.BASE_PATH || '/'

export default defineConfig({
  base,
  plugins: [
    tsconfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        // The layout viewer (public/layouts) is static HTML: crawling it would write the app's 404 page over its files.
        filter: (page) => !page.path.includes('/layouts/'),
      },
      pages: [{ path: '/' }, { path: '/404' }],
    }),
    viteReact(),
  ],
})
