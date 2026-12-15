/**
 * Pure-JS Windows PE executable icon & metadata embedder (zero Wine / zero rcedit dependency).
 * Runs automatically as electron-builder's `afterPack` hook on both Windows and Linux (Vercel Sandbox),
 * ensuring `Obsidian Client.exe`, Desktop shortcut, Start Menu shortcut, and Taskbar ALWAYS display
 * the official Obsidian block icon (`icon.ico`) even when `signAndEditExecutable=false`.
 */
const fs = require('fs')
const path = require('path')
const ResEdit = require('resedit')

function embedIconIntoExe(exePath, icoPath, versionStr) {
  if (!fs.existsSync(exePath)) {
    throw new Error(`[embed-win-icon] Executable not found: ${exePath}`)
  }
  if (!fs.existsSync(icoPath)) {
    throw new Error(`[embed-win-icon] Icon not found: ${icoPath}`)
  }

  const exeData = fs.readFileSync(exePath)
  // ignoreCert: true strips stock Electron's Microsoft signature cleanly before modifying PE resources
  const exe = ResEdit.NtExecutable.from(exeData, { ignoreCert: true })
  const res = ResEdit.NtExecutableResource.from(exe)
  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath))
  const iconItems = iconFile.icons.map((item) => item.data)

  const existingGroups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)
  const targetIconId = existingGroups.length > 0 ? existingGroups[0].id : 1
  const targetLang = existingGroups.length > 0 ? existingGroups[0].lang : 1033

  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    targetIconId,
    targetLang,
    iconItems
  )

  // Update Windows PE VersionInfo so Task Manager, Explorer tooltip & Taskbar show "Obsidian Client"
  const viList = ResEdit.Resource.VersionInfo.fromEntries(res.entries)
  if (viList.length > 0) {
    const vi = viList[0]
    const cleanVer = String(versionStr || '4.1.0').split('-')[0]
    const parts = cleanVer.split('.').map((n) => parseInt(n, 10) || 0)
    const [maj = 4, min = 1, pat = 0] = parts
    vi.setFileVersion(maj, min, pat, 0, targetLang)
    vi.setProductVersion(maj, min, pat, 0, targetLang)
    vi.setStringValues(
      { lang: targetLang, codepage: 1200 },
      {
        CompanyName: 'Obsidian Client',
        FileDescription: 'Obsidian Client — Next-Gen Minecraft Launcher',
        ProductName: 'Obsidian Client',
        InternalName: 'ObsidianClient',
        OriginalFilename: 'Obsidian Client.exe',
        LegalCopyright: 'Copyright (c) 2026 Obsidian Client'
      }
    )
    vi.outputToResourceEntries(res.entries)
  }

  res.outputResource(exe)
  const newBinary = Buffer.from(exe.generate())
  fs.writeFileSync(exePath, newBinary)
  console.log(
    `[embed-win-icon] Embedded ${iconItems.length} icon frames into ${path.basename(exePath)} (${newBinary.length} bytes)`
  )
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return

  const rootDir = path.resolve(__dirname, '..')
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'))
  const productFilename = context.packager?.appInfo?.productFilename || 'Obsidian Client'
  const exePath = path.join(context.appOutDir, `${productFilename}.exe`)

  const icoCandidates = [
    path.join(rootDir, 'build', 'icon.ico'),
    path.join(rootDir, 'resources', 'icons', 'icon.ico')
  ]
  const icoPath = icoCandidates.find((p) => fs.existsSync(p))
  if (!icoPath) {
    throw new Error('[embed-win-icon] Neither build/icon.ico nor resources/icons/icon.ico exists!')
  }

  embedIconIntoExe(exePath, icoPath, pkg.version)
}

module.exports = exports.default
module.exports.embedIconIntoExe = embedIconIntoExe
