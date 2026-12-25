import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const site = resolve('dist-pages')
const catalog = JSON.parse(readFileSync(join(site, 'exercises.json'), 'utf8'))
const ids = Object.values(catalog).flatMap(groups => Object.values(groups)
  .flatMap(gear => Object.values(gear).flat().map(move => move.id)))
assert.equal(new Set(ids).size, 256)
for (const path of ['.nojekyll', 'index.html', 'hero.webp', 'countryside.webp']) {
  assert(statSync(join(site, path)).isFile())
}
for (const [folder, extension] of [['videos', 'mp4'], ['moves', 'webp'], ['posters', 'webp']]) {
  assert.deepEqual(readdirSync(join(site, folder)).sort(), ids.map(id => id + '.' + extension).sort())
}
const files = readdirSync(site, {recursive: true, withFileTypes: true})
let total = 0
for (const f of files) {
  assert(!f.isSymbolicLink(), f.name)
  if (f.isFile()) total += statSync(join(f.parentPath, f.name)).size
}
assert(total < 1_000_000_000, '网页体积超出 GitHub Pages 容量')
console.log('已核对', ids.length, '个动作，站点大小', (total / 1e6).toFixed(1), 'MB')
if (process.argv.includes('--check')) process.exit(0)

// Stage only the generated site, using a separate index so the main checkout stays intact.
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim()
const parent = git('rev-parse', 'HEAD')
const previous = git('ls-remote', '--heads', 'origin', 'gh-pages').split(/\s/)[0]
if (previous) git('fetch', '--no-tags', 'origin', 'gh-pages')
const tmp = mkdtempSync(join(tmpdir(), 'fitness-pages-'))
try {
  const env = {...process.env, GIT_INDEX_FILE: join(tmp, 'index'),
    GIT_DIR: git('rev-parse','--absolute-git-dir'), GIT_WORK_TREE: site}
  const staged = (...args) => execFileSync('git', args, {cwd:site, env, encoding:'utf8'}).trim()
  staged('add', '-f', '--all', '.')
  const tree = staged('write-tree')
  if (previous && git('rev-parse', previous + '^{tree}') === tree) {
    console.log('远程页面已是当前版本')
  } else {
    const commit = git('commit-tree', tree, '-p', previous || parent, '-m', '发布健身部网页 ' + parent.slice(0,8))
    git('push', 'origin', commit + ':refs/heads/gh-pages')
    console.log('已发布', commit)
  }
} finally {
  rmSync(tmp, {recursive:true, force:true})
}
