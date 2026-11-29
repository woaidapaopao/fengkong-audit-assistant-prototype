import { defineConfig, type ConfigEnv } from 'vite'
import react from '@vitejs/plugin-react'

// PAGES_BASE 只由 GitHub Pages 工作流设置。生产构建（以及用同一变量做的 preview）走子路径。
// `npm run dev` 始终从 / 提供，即使环境变量碰巧存在。
function pagesBase(env: ConfigEnv): string {
  if (env.command !== 'build' && !env.isPreview) return '/'
  const raw = process.env.PAGES_BASE?.trim()
  if (!raw) return '/'
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

export default defineConfig((env) => ({
  base: pagesBase(env),
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 4178,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4178,
    strictPort: true,
  },
}))
