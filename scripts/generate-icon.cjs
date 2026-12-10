// Verifica la presenza delle icone ufficiali Obsidian (generate da logo-soloblocco)
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const rootDir = path.resolve(__dirname, '..')
const iconPng = path.join(rootDir, 'build', 'icon.png')
const iconIco = path.join(rootDir, 'build', 'icon.ico')
const runtimeIcon = path.join(rootDir, 'resources', 'icons', 'icon.png')

if (!fs.existsSync(iconPng) || !fs.existsSync(iconIco) || !fs.existsSync(runtimeIcon)) {
  const pyScript = path.join(__dirname, 'prepare-brand-assets.py')
  if (fs.existsSync(pyScript)) {
    console.log('[generate-icon] Rigenero icone ufficiali da logo-soloblocco...')
    execFileSync('python', [pyScript], { stdio: 'inherit' })
  } else {
    throw new Error('Mancano build/icon.png o build/icon.ico e prepare-brand-assets.py non trovato.')
  }
} else {
  console.log('[generate-icon] Icone ufficiali logo-soloblocco pronte:', iconPng, iconIco)
}
