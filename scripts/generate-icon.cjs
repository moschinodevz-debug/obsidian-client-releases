// Genera build/icon.png (256x256) per l'eseguibile e l'installer Windows
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const SIZE = 256
const table = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const t = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crc])
}

const raw = Buffer.alloc(SIZE * (1 + SIZE * 4))
for (let y = 0; y < SIZE; y++) {
  const row = y * (1 + SIZE * 4)
  raw[row] = 0
  for (let x = 0; x < SIZE; x++) {
    const dx = x - 127.5
    const dy = y - 127.5
    const d = Math.hypot(dx, dy)
    let px = [0, 0, 0, 0]
    if (d <= 124) {
      const t = (x + y) / (2 * SIZE)
      if (d >= 96) {
        // anello gradiente viola -> ciano
        px = [Math.round(124 * (1 - t) + 6 * t), Math.round(58 * (1 - t) + 182 * t), Math.round(237 * (1 - t) + 212 * t), 255]
      } else if (Math.abs(dx) + Math.abs(dy) < 54) {
        px = [6, 182, 212, 255] // diamante ossidiana ciano
      } else {
        px = [14, 16, 26, 255]
      }
    }
    raw.set(px, row + 1 + x * 4)
  }
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8
ihdr[9] = 6
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
])
const out = path.join(__dirname, '..', 'build', 'icon.png')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, png)
console.log('Icona generata:', out)
