const fs = require('fs')
const path = require('path')
const os = require('os')
const { execFileSync } = require('child_process')
const axios = require('axios')
const AdmZip = require('adm-zip')

function findJavac25Recursive(dir, depth = 3) {
  if (!fs.existsSync(dir) || depth < 0) return null
  const direct = path.join(dir, 'bin', 'javac.exe')
  if (fs.existsSync(direct)) return direct
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const found = findJavac25Recursive(path.join(dir, entry.name), depth - 1)
      if (found) return found
    }
  }
  return null
}

async function ensureJavac25() {
  const adoptiumRoot = 'C:\\Program Files\\Eclipse Adoptium'
  if (fs.existsSync(adoptiumRoot)) {
    for (const dir of fs.readdirSync(adoptiumRoot)) {
      if (dir.includes('25')) {
        const p = path.join(adoptiumRoot, dir, 'bin', 'javac.exe')
        if (fs.existsSync(p)) return p
      }
    }
  }

  const localCache = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'obsidian-build-jdk25')
  const cached = findJavac25Recursive(localCache)
  if (cached) return cached

  fs.mkdirSync(localCache, { recursive: true })
  const zipPath = path.join(localCache, 'temurin-jdk25.zip')
  const url =
    'https://api.adoptium.net/v3/binary/latest/25/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk'

  console.log('[build-social-mod] Downloading portable JDK 25 from Adoptium...')
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    maxRedirects: 8,
    timeout: 120000,
    headers: { 'User-Agent': 'ObsidianClientBuilder/2.7.1' }
  })
  fs.writeFileSync(zipPath, Buffer.from(res.data))
  console.log('[build-social-mod] Extracting JDK 25...')
  const zip = new AdmZip(zipPath)
  zip.extractAllTo(localCache, true)
  try {
    fs.unlinkSync(zipPath)
  } catch {
    // ignore
  }

  const extracted = findJavac25Recursive(localCache)
  if (!extracted) {
    throw new Error(`JDK 25 extracted to ${localCache} but javac.exe not found`)
  }
  return extracted
}

function findLatestJar(dir) {
  if (!fs.existsSync(dir)) return null
  const found = []
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.jar')) found.push(full)
    }
  }
  walk(dir)
  found.sort()
  return found.length > 0 ? found[found.length - 1] : null
}

async function main() {
  require('./generate-cosmetic-textures.cjs')
  require('./generate-ccg-cards.cjs')
  const rootDir = path.resolve(__dirname, '..')
  const modRoot = path.join(rootDir, 'mod', 'obsidian-social')
  const srcRoot = path.join(modRoot, 'src', 'main', 'java')
  const resRoot = path.join(modRoot, 'src', 'main', 'resources')
  const outJar = path.join(rootDir, 'resources', 'mods', 'obsidian-social-26x.jar')

  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const obsidianMcDir = path.join(appData, '.obsidian-client')
  const versionsDir = path.join(obsidianMcDir, 'versions')
  const libsDir = path.join(obsidianMcDir, 'libraries')

  const mcJar =
    [path.join(versionsDir, '26.4', '26.4.jar'), path.join(versionsDir, '26.3', '26.3.jar')].find((p) =>
      fs.existsSync(p)
    ) || findLatestJar(versionsDir)

  if (!mcJar) {
    throw new Error(`Minecraft client jar not found under ${versionsDir}`)
  }

  const collectAllJars = (dir) => {
    const res = []
    if (!fs.existsSync(dir)) return res
    const walk = (d) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (entry.name.endsWith('.jar') && !entry.name.includes('-natives-')) res.push(full)
      }
    }
    walk(dir)
    return res
  }

  const cpJars = [mcJar, ...collectAllJars(libsDir)]
  if (cpJars.length < 5) {
    throw new Error(`Expected Fabric & Minecraft libraries under ${libsDir}`)
  }

  const javaFiles = []
  const collectJava = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name)
      if (entry.isDirectory()) collectJava(full)
      else if (entry.name.endsWith('.java')) javaFiles.push(full)
    }
  }
  collectJava(srcRoot)

  const tmpClasses = fs.mkdtempSync(path.join(os.tmpdir(), 'obsidian-social-classes-'))
  try {
    const javac = await ensureJavac25()
    console.log('[build-social-mod] Compiling with:', javac)
    console.log('[build-social-mod] Target MC jar:', mcJar)

    execFileSync(
      javac,
      [
        '--release',
        '25',
        '-proc:none',
        '-encoding',
        'UTF-8',
        '-cp',
        cpJars.join(path.delimiter),
        '-d',
        tmpClasses,
        ...javaFiles
      ],
      { stdio: 'inherit' }
    )

    const zip = new AdmZip()
    zip.addFile(
      'META-INF/MANIFEST.MF',
      Buffer.from('Manifest-Version: 1.0\r\nCreated-By: Obsidian Client Builder\r\n\r\n', 'utf8')
    )

    const addDirToZip = (baseDir, prefix = '') => {
      for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
        const full = path.join(baseDir, entry.name)
        const zipPath = prefix ? `${prefix}/${entry.name}` : entry.name
        if (entry.isDirectory()) addDirToZip(full, zipPath)
        else zip.addFile(zipPath, fs.readFileSync(full))
      }
    }

    addDirToZip(tmpClasses)
    addDirToZip(resRoot)

    fs.mkdirSync(path.dirname(outJar), { recursive: true })
    zip.writeZip(outJar)
    const size = fs.statSync(outJar).size
    console.log(`[build-social-mod] Built ${outJar} (${size} bytes)`)
  } finally {
    fs.rmSync(tmpClasses, { recursive: true, force: true })
  }
}

main().catch((err) => {
  console.error('[build-social-mod] FAILED:', err)
  process.exit(1)
})
