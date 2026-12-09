const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const ROOT = path.resolve(__dirname, '..')
const RELEASE_DIR = path.join(ROOT, 'release')
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'))
const VERSION = PKG.version

function loadToken() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN.trim()
  const envFile = path.join(ROOT, '.env.local')
  if (fs.existsSync(envFile)) {
    const text = fs.readFileSync(envFile, 'utf-8')
    const match = /^BLOB_READ_WRITE_TOKEN=["']?([^"'\r\n]+)["']?/m.exec(text)
    if (match) return match[1].trim()
  }
  throw new Error('BLOB_READ_WRITE_TOKEN non trovato in .env.local. Esegui: vercel env pull .env.local --yes')
}

function uploadFile(token, localPath, remotePathname, cacheMaxAge) {
  if (!fs.existsSync(localPath)) {
    throw new Error(`File mancante: ${localPath}`)
  }
  const sizeMB = (fs.statSync(localPath).size / 1024 / 1024).toFixed(2)
  console.log(`[publish-blob] Uploading ${path.basename(localPath)} (${sizeMB} MB) -> ${remotePathname} ...`)

  const args = [
    'blob',
    'put',
    localPath,
    '--access',
    'public',
    '--allow-overwrite',
    '--multipart',
    '--cache-control-max-age',
    String(cacheMaxAge),
    '--pathname',
    remotePathname,
    '--rw-token',
    token
  ]

  const res = spawnSync(process.platform === 'win32' ? 'vercel.cmd' : 'vercel', args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  })

  if (res.status !== 0) {
    throw new Error(`Upload fallito per ${remotePathname} (exit ${res.status})`)
  }
}

function main() {
  const token = loadToken()
  const exeName = `ObsidianClient-Setup-${VERSION}.exe`
  const blockmapName = `${exeName}.blockmap`

  // Upload installer and blockmap FIRST, then latest.yml LAST so clients never see a half-uploaded release
  uploadFile(token, path.join(RELEASE_DIR, exeName), `releases/${exeName}`, 2592000)
  uploadFile(token, path.join(RELEASE_DIR, blockmapName), `releases/${blockmapName}`, 2592000)
  uploadFile(token, path.join(RELEASE_DIR, 'latest.yml'), 'releases/latest.yml', 60)

  console.log('')
  console.log('============================================================')
  console.log(`  Obsidian Client v${VERSION} pubblicato su Vercel Blob CDN!`)
  console.log(`  Feed: https://xnzpr6uysjyvtibb.public.blob.vercel-storage.com/releases/latest.yml`)
  console.log(`  EXE:  https://xnzpr6uysjyvtibb.public.blob.vercel-storage.com/releases/${exeName}`)
  console.log('============================================================')
}

main()
