// Verifica e sincronizza le icone ufficiali Obsidian (logo-soloblocco) tra resources/icons e build/
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const rootDir = path.resolve(__dirname, '..')
const buildDir = path.join(rootDir, 'build')
const resIconsDir = path.join(rootDir, 'resources', 'icons')

fs.mkdirSync(buildDir, { recursive: true })
fs.mkdirSync(resIconsDir, { recursive: true })

const buildPng = path.join(buildDir, 'icon.png')
const buildIco = path.join(buildDir, 'icon.ico')
const runtimePng = path.join(resIconsDir, 'icon.png')
const runtimeIco = path.join(resIconsDir, 'icon.ico')

// Sincronizza bidirezionalmente così un git clone fresco ha sempre build/icon.ico e resources/icons/icon.ico
if (!fs.existsSync(buildIco) && fs.existsSync(runtimeIco)) {
  fs.copyFileSync(runtimeIco, buildIco)
}
if (!fs.existsSync(runtimeIco) && fs.existsSync(buildIco)) {
  fs.copyFileSync(buildIco, runtimeIco)
}
if (!fs.existsSync(buildPng) && fs.existsSync(runtimePng)) {
  fs.copyFileSync(runtimePng, buildPng)
}
if (!fs.existsSync(runtimePng) && fs.existsSync(buildPng)) {
  fs.copyFileSync(buildPng, runtimePng)
}

if (!fs.existsSync(buildPng) || !fs.existsSync(buildIco) || !fs.existsSync(runtimePng) || !fs.existsSync(runtimeIco)) {
  const pyScript = path.join(__dirname, 'prepare-brand-assets.py')
  if (fs.existsSync(pyScript)) {
    console.log('[generate-icon] Rigenero icone ufficiali da logo-soloblocco...')
    execFileSync('python', [pyScript], { stdio: 'inherit' })
    if (fs.existsSync(buildIco) && !fs.existsSync(runtimeIco)) {
      fs.copyFileSync(buildIco, runtimeIco)
    }
  } else {
    throw new Error('Mancano build/icon.png o build/icon.ico e prepare-brand-assets.py non trovato.')
  }
}

console.log('[generate-icon] Icone ufficiali Obsidian pronte:', buildIco, runtimeIco)
