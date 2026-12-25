import { defineConfig, type Plugin } from 'vite'
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'

const catalog = readFileSync('./public/exercises.json', 'utf8')
// Match the phone server's short URLs in development and portable static builds.
function demonstrations(pages: boolean, useMasters: boolean): Plugin {
  const files = new Map<string, string>()
  const groups: Record<string, Record<string, Record<string, { id:string; name:string }[]>>> = JSON.parse(catalog)
  for (const [type, parts] of Object.entries(groups)) {
    for (const [body, equipment] of Object.entries(parts)) {
      for (const { id, name } of Object.values(equipment).flat()) {
        if (!/^[a-z0-9-]+$/.test(id) || [type, body, name].some(s => !s || /[\\/\0]/.test(s) || /^\.{1,2}$/.test(s))) throw Error('无效视频名称')
        const master = '视频教学/' + type + '/' + body + '/' + name + '-成年男性3D示范-中文讲解.mp4'
        files.set('/videos/' + id + '.mp4', useMasters ? master : 'web-videos/' + id + '.mp4')
      }
    }
  }
  return {
    name: 'fitness-demonstrations',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const file = files.get((req.url || '').split('?')[0])
        if (file) req.url = '/' + file.split('/').map(encodeURIComponent).join('/')
        next()
      })
    },
    writeBundle({ dir }) {
      if (!dir) return
      if (pages) writeFileSync(join(dir, '.nojekyll'), '')
      mkdirSync(join(dir, 'videos'), { recursive: true })
      for (const [url, file] of files) {
        copyFileSync(file, join(dir, url), constants.COPYFILE_FICLONE)
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const pages = mode === 'pages'
  const useMasters = !pages && existsSync('视频教学/视频索引.json')
  return {
    plugins: [react(), demonstrations(pages, useMasters)],
    base: './',
    build: { outDir: pages ? 'dist-pages' : 'dist' },
    define: { __EXERCISES__: catalog, __USE_MASTERS__: JSON.stringify(useMasters) },
  }
})
