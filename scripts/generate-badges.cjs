'use strict'

const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const SRC_BADGES_DIR = path.resolve(__dirname, '..', 'src', 'assets', 'badges')
const MOD_BADGES_DIR = path.resolve(
  __dirname,
  '..',
  'mod',
  'obsidian-social',
  'src',
  'main',
  'resources',
  'assets',
  'obsidian_social',
  'textures',
  'badges'
)

fs.mkdirSync(SRC_BADGES_DIR, { recursive: true })
fs.mkdirSync(MOD_BADGES_DIR, { recursive: true })

// Pure-Node RGBA PNG encoder (16x16)
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crc])
}

function encodePng16(rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(16, 0)
  ihdr.writeUInt32BE(16, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const rows = []
  for (let y = 0; y < 16; y++) {
    const row = Buffer.alloc(1 + 16 * 4)
    row[0] = 0
    rgba.copy(row, 1, y * 16 * 4, (y + 1) * 16 * 4)
    rows.push(row)
  }
  const idat = zlib.deflateSync(Buffer.concat(rows), { level: 9 })
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function hexToRgba(hex, a = 255) {
  const h = hex.replace('#', '')
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
    a
  ]
}

function renderGrid(grid, palette, addOutline = true) {
  // Expand or normalize to 16x16
  const base = Array.from({ length: 16 }, (_, y) => {
    const line = grid[y] || '................'
    return Array.from({ length: 16 }, (_, x) => line[x] || '.')
  })

  const buf = Buffer.alloc(16 * 16 * 4, 0)
  const setPx = (x, y, rgba) => {
    if (x < 0 || x >= 16 || y < 0 || y >= 16) return
    const off = (y * 16 + x) * 4
    buf[off] = rgba[0]
    buf[off + 1] = rgba[1]
    buf[off + 2] = rgba[2]
    buf[off + 3] = rgba[3]
  }

  // Optional 1px dark crisp pixel-art outline around filled pixels
  if (addOutline) {
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1]
    ]
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (base[y][x] !== '.') continue
        let touches = false
        for (const [dx, dy] of dirs) {
          const nx = x + dx
          const ny = y + dy
          if (nx >= 0 && nx < 16 && ny >= 0 && ny < 16 && base[ny][nx] !== '.') {
            touches = true
            break
          }
        }
        if (touches) {
          setPx(x, y, [18, 12, 32, 235])
        }
      }
    }
  }

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = base[y][x]
      if (ch === '.' || !palette[ch]) continue
      setPx(x, y, hexToRgba(palette[ch]))
    }
  }

  return encodePng16(buf)
}

const BADGES = {
  sword: {
    palette: { W: '#F5F3FF', L: '#C084FC', P: '#9333EA', G: '#FACC15', H: '#78350F', D: '#581C87' },
    grid: [
      '................',
      '............WW..',
      '...........WLLW.',
      '..........WLLPW.',
      '.........WLLPD..',
      '........WLLPD...',
      '.......WLLPD....',
      '......WLLPD.....',
      '..GG.WLLPD......',
      '...GGLPD........',
      '....GGD.........',
      '...GGHG.........',
      '..GH..GG........',
      '.GH.............',
      '.G..............',
      '................'
    ]
  },
  crown: {
    palette: { Y: '#FACC15', O: '#F59E0B', L: '#FEF08A', P: '#A855F7', C: '#22D3EE', R: '#EF4444' },
    grid: [
      '................',
      '................',
      '................',
      '..L..........L..',
      '..YL...LL...LY..',
      '..YY..YLLY..YY..',
      '..YYO.YYYY.OYY..',
      '..YYYYYYYYYYYY..',
      '..YYRYYPYYCYYY..',
      '..YYOOYYYYOOYY..',
      '..OOOOOOOOOOOO..',
      '..YYYYYYYYYYYY..',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  diamond: {
    palette: { L: '#E0F2FE', C: '#38BDF8', B: '#0284C7', D: '#0369A1', W: '#FFFFFF' },
    grid: [
      '................',
      '................',
      '....CCCCCCCC....',
      '...CLLWWWWLLC...',
      '..CLCCCCCCCCBC..',
      '.CCWWWWCCCCCCBC.',
      '.CCBBBBBBBBBBBC.',
      '..CBCCCCCCCCBC..',
      '...CBCCCCCCBC...',
      '....CBCCCCBC....',
      '.....CBCCBC.....',
      '......CBBC......',
      '.......CC.......',
      '................',
      '................',
      '................'
    ]
  },
  shield: {
    palette: { B: '#CBD5E1', D: '#64748B', P: '#9333EA', L: '#C084FC', W: '#F8FAFC' },
    grid: [
      '................',
      '...BBBBBBBBBB...',
      '..BWWWWWWWWWWB..',
      '..BWPPPPPPPPWB..',
      '..BWPLLLLLLPWB..',
      '..BWPLPPPPPPWB..',
      '..BWPLPPPPPPWB..',
      '..BWPPLPPPPLWB..',
      '...BWPPPPPPWB...',
      '...BWWPPPPWWB...',
      '....BWWPPWWB....',
      '.....BWWWWB.....',
      '......BWWB......',
      '.......BB.......',
      '................',
      '................'
    ]
  },
  trophy: {
    palette: { Y: '#FACC15', L: '#FEF08A', O: '#D97706', B: '#78350F' },
    grid: [
      '................',
      '....YYYYYYYY....',
      '..OOYLLLLLLYYO..',
      '.O..YYYYYYYY..O.',
      '.O..YYLLYYYY..O.',
      '..OOYYYYYYYYOO..',
      '....YYYYYYYY....',
      '.....YYYYYY.....',
      '......OOOO......',
      '.......YY.......',
      '.......YY.......',
      '......OOOO......',
      '....BBBBBBBB....',
      '...BBBBBBBBBB...',
      '................',
      '................'
    ]
  },
  flame: {
    palette: { R: '#EF4444', O: '#F97316', Y: '#FACC15', W: '#FEF9C3' },
    grid: [
      '................',
      '.......RR.......',
      '......ROR.......',
      '.....ROOOR......',
      '....ROYYOOR.....',
      '....ROYYOORR....',
      '...ROYWWYOOR....',
      '..RROYWWYOORR...',
      '..ROYWWWWYOOR...',
      '..ROYWWWWYOOR...',
      '..ROYYYYYYOOR...',
      '...ROOOOOOOR....',
      '....RRRRRRR.....',
      '.....RRRRR......',
      '................',
      '................'
    ]
  },
  star: {
    palette: { Y: '#FACC15', L: '#FEF08A', O: '#F59E0B' },
    grid: [
      '................',
      '.......YY.......',
      '.......YY.......',
      '......YLLY......',
      '......YYYY......',
      '.YYYYYLLLLYYYYY.',
      '..YYYYLLLLYYYY..',
      '...YYYYYYYYYY...',
      '....YYYYYYYY....',
      '....YYYOOYYY....',
      '...YYY....YYY...',
      '...YY......YY...',
      '..YO........OY..',
      '................',
      '................',
      '................'
    ]
  },
  heart: {
    palette: { R: '#EF4444', L: '#FCA5A5', D: '#B91C1C', W: '#FFFFFF' },
    grid: [
      '................',
      '................',
      '...RRR....RRR...',
      '..RLLLR..RRRRR..',
      '.RLWLLRRRRRRRDR.',
      '.RLLRRRRRRRRRDR.',
      '.RRRRRRRRRRRRDR.',
      '.RRRRRRRRRRRRDR.',
      '..RRRRRRRRRRDR..',
      '...RRRRRRRRDR...',
      '....RRRRRRDR....',
      '.....RRRRDR.....',
      '......RRDR......',
      '.......RR.......',
      '................',
      '................'
    ]
  },
  snowflake: {
    palette: { W: '#FFFFFF', L: '#BAE6FD', C: '#38BDF8' },
    grid: [
      '.......WW.......',
      '.....W.LL.W.....',
      '..W...CCCC...W..',
      '...W..CCCC..W...',
      '.W.LLCCCCCCLL.W.',
      '...CCCCWWCCCC...',
      '..CCCCWWWWCCCC..',
      'WWCCCWWWWWWCCCWW',
      'WWCCCWWWWWWCCCWW',
      '..CCCCWWWWCCCC..',
      '...CCCCWWCCCC...',
      '.W.LLCCCCCCLL.W.',
      '...W..CCCC..W...',
      '..W...CCCC...W..',
      '.....W.LL.W.....',
      '.......WW.......'
    ]
  },
  wrench: {
    palette: { L: '#E2E8F0', S: '#94A3B8', D: '#475569', P: '#A855F7' },
    grid: [
      '................',
      '.........SSS....',
      '........SLLLS...',
      '.......SLL..S...',
      '.......SL.......',
      '.......SLL..S...',
      '......SSLLLS....',
      '.....SLLSSS.....',
      '....SLLS........',
      '...SLLS.........',
      '..SLLS..........',
      '.SLLS...........',
      '.SPS............',
      '.SS.............',
      '................',
      '................'
    ]
  },
  bolt: {
    palette: { Y: '#FACC15', L: '#FEF9C3', O: '#F59E0B' },
    grid: [
      '................',
      '........YYYY....',
      '.......YLLY.....',
      '......YLLY......',
      '.....YLLY.......',
      '....YLLYYYYYY...',
      '...YLLLLLLLY....',
      '......OOYYLY....',
      '.......YLLY.....',
      '......YLLY......',
      '.....YLLY.......',
      '....YLLY........',
      '...YOO..........',
      '..YO............',
      '................',
      '................'
    ]
  },
  dragon: {
    palette: { D: '#1E1B4B', P: '#9333EA', L: '#E879F9', E: '#F472B6', W: '#F8FAFC' },
    grid: [
      '................',
      '..L..........L..',
      '.LPL........LPL.',
      '..DPDDDDDDDDPD..',
      '..DDDDDDDDDDDD..',
      '.DDWWDDDDDDWWDD.',
      '.DDEEDDDDDDEEDD.',
      '.DDDDDDDDDDDDDD.',
      '..DDDDPPPPDDDD..',
      '..DDDDDDDDDDDD..',
      '...DDWDDDDWDD...',
      '....DDDDDDDD....',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  ghost: {
    palette: { W: '#F8FAFC', S: '#CBD5E1', D: '#1E293B', P: '#C084FC' },
    grid: [
      '................',
      '.....WWWWWW.....',
      '....WWWWWWWW....',
      '...WWWWWWWWWW...',
      '...WWWDDWWDDW...',
      '...WWWDDWWDDW...',
      '...WWWWWWWWWW...',
      '...WWPWWWWPWW...',
      '...WWWWWWWWWW...',
      '...WWWWWWWWWS...',
      '...WWWWWWWWWS...',
      '...WWWWWWWWWS...',
      '...WW.WWW.WWS...',
      '...W...W...WS...',
      '................',
      '................'
    ]
  },
  crystal: {
    palette: { W: '#F5D0FE', L: '#E879F9', P: '#9333EA', D: '#581C87' },
    grid: [
      '................',
      '.......WW.......',
      '......WLLW......',
      '.....WLLLPW.....',
      '....WLLLLPPW....',
      '...WLLLLPPPPD...',
      '...WLLLPPPPPD...',
      '...WLLPPPPPPD...',
      '...WLPPPPPPDD...',
      '....WPPPPDDD....',
      '.....WPPDDD.....',
      '......WPDD......',
      '.......PD.......',
      '................',
      '................',
      '................'
    ]
  },
  potion: {
    palette: { C: '#A16207', G: '#E2E8F0', P: '#D946EF', L: '#F5D0FE', D: '#7E22CE' },
    grid: [
      '................',
      '......CCCC......',
      '......CCCC......',
      '.....GGGGGG.....',
      '......GGGG......',
      '......GGGG......',
      '....GGGGGGGG....',
      '...GGLLLLLLGG...',
      '..GGPPPPPPPPGG..',
      '..GGPPPPPPPPGG..',
      '..GGPPDDDDPPGG..',
      '..GGDDDDDDDDGG..',
      '...GGDDDDDDGG...',
      '....GGGGGGGG....',
      '................',
      '................'
    ]
  },
  gapple: {
    palette: { G: '#78350F', L: '#FEF9C3', Y: '#FACC15', O: '#D97706', R: '#F59E0B' },
    grid: [
      '................',
      '.......GG.......',
      '.......G........',
      '....YYYYYYYY....',
      '..YYLLLLYYYYYY..',
      '.YYLLWYYYYYYYYO.',
      '.YYLLYYYYYYYYYO.',
      '.YYYYYYYYYYYYYO.',
      '.YYYYYYYYYYYYRO.',
      '.YYYYYYYYYYYROO.',
      '..YYYYYYYYYROO..',
      '...YYYYYYYROO...',
      '....YYY..ROO....',
      '................',
      '................',
      '................'
    ]
  },
  emerald: {
    palette: { W: '#D1FAE5', L: '#34D399', G: '#10B981', D: '#047857' },
    grid: [
      '................',
      '......GGGG......',
      '....GGLLLLGG....',
      '...GLWWWWWWLG...',
      '..GLWGGGGGGGLD..',
      '..GLGGGGGGGGGD..',
      '..GGGGGGGGGGDD..',
      '..GGGGGGGGGGDD..',
      '..GGGGGGGGGGDD..',
      '..GGGGGGGGGGDD..',
      '...GGGGGGGGDD...',
      '....GGDDDDDD....',
      '......DDDD......',
      '................',
      '................',
      '................'
    ]
  },
  compass: {
    palette: { S: '#94A3B8', L: '#E2E8F0', D: '#334155', R: '#EF4444', W: '#F8FAFC' },
    grid: [
      '................',
      '.....LLLLLL.....',
      '...LLSSSSSSLL...',
      '..LSDDDDDDDDSL..',
      '..LSDDDWWDDDSL..',
      '.LSDDDDWWDDDDSL.',
      '.LSDDDDRRDDDDSL.',
      '.LSDDDRRRRDDDDSL',
      '.LSDDDDDDDDDDSL.',
      '..LSDDSSSSDDDSL.',
      '..LSDDDDDDDDSL..',
      '...LLSSSSSSLL...',
      '.....LLLLLL.....',
      '................',
      '................',
      '................'
    ]
  },
  skull: {
    palette: { W: '#F8FAFC', S: '#CBD5E1', D: '#0F172A', P: '#A855F7' },
    grid: [
      '................',
      '....WWWWWWWW....',
      '...WWWWWWWWWW...',
      '..WWWWWWWWWWWW..',
      '..WWWWWWWWWWWW..',
      '..WWDDDWWDDDWW..',
      '..WWDPDWWDPDWW..',
      '..WWWWWWWWWWWW..',
      '...WWWWDDWWWW...',
      '...WWWWWWWWWS...',
      '....WW.WW.WWS...',
      '....WW.WW.WW....',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  cat: {
    palette: { O: '#F59E0B', L: '#FDE68A', W: '#FFFFFF', D: '#1E293B', P: '#FB7185' },
    grid: [
      '................',
      '..OO........OO..',
      '..OLO......OLO..',
      '..OOOOOOO.OOOO..',
      '..OOOOOOOOOOOO..',
      '..OODDOOOODDOO..',
      '..OOWDOOOODWOO..',
      '..OOOOOPOOOOOO..',
      '...OOLLLLLLOO...',
      '....OOOOOOOO....',
      '....OOLLLLOO....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  music: {
    palette: { L: '#E879F9', P: '#A855F7', D: '#6B21A8' },
    grid: [
      '................',
      '.......LLLLLLL..',
      '......LLLLLLLL..',
      '......PPPPPPPP..',
      '......PP....PP..',
      '......PP....PP..',
      '......PP....PP..',
      '......PP....PP..',
      '....PPPP....PP..',
      '...PLLLP..PPPP..',
      '...PLPPP.PLLLP..',
      '....PPP..PLPPP..',
      '..........PPP...',
      '................',
      '................',
      '................'
    ]
  },
  tux: {
    palette: { B: '#0F172A', W: '#F8FAFC', Y: '#FACC15', O: '#F97316' },
    grid: [
      '................',
      '.....BBBBBB.....',
      '....BBBBBBBB....',
      '...BBBBBBBBBB...',
      '...BBWWBBWWBB...',
      '...BBWBBBBWBB...',
      '...BBBBYYBBBB...',
      '....BBOOOOBB....',
      '...BBWWWWWWBB...',
      '..BBBWWWWWWBBB..',
      '..BBBWWWWWWBBB..',
      '...BBWWWWWWBB...',
      '...YYBBBBBBYY...',
      '..YYY......YYY..',
      '................',
      '................'
    ]
  },
  rocket: {
    palette: { R: '#EF4444', W: '#F8FAFC', S: '#94A3B8', C: '#38BDF8', Y: '#FACC15', O: '#F97316' },
    grid: [
      '................',
      '.......RR.......',
      '......RRRR......',
      '.....RWWWW......',
      '.....WWCCWW.....',
      '....WWWCCWWW....',
      '....WWWWWWWW....',
      '...RWWWWWWWWR...',
      '..RRWWWWWWWWRR..',
      '.RRR.SSSSSS.RRR.',
      '.....YYOOYY.....',
      '......YOOY......',
      '......YYYY......',
      '.......YY.......',
      '................',
      '................'
    ]
  },
  check: {
    palette: { G: '#10B981', L: '#6EE7B7', W: '#FFFFFF' },
    grid: [
      '................',
      '....GGGGGGGG....',
      '..GGGGGGGGGGGG..',
      '.GGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGWWG.',
      '.GGGGGGGGGGWWLG.',
      '.GGGGGGGGWWLLGG.',
      '.GGWWGGGWWLGGGG.',
      '.GGWWWGWWLGGGGG.',
      '..GGWWWWLGGGGG..',
      '..GGGWWLGGGGGG..',
      '...GGGGGGGGGG...',
      '....GGGGGGGG....',
      '................',
      '................',
      '................'
    ]
  },
  infinity: {
    palette: { P: '#A855F7', L: '#E879F9', C: '#22D3EE', W: '#F5D0FE' },
    grid: [
      '................',
      '................',
      '................',
      '................',
      '..LLLL....CCCC..',
      '.LLWWLL..CCWWCC.',
      '.PP..PPCCPP..CC.',
      '.PP...PCCP...CC.',
      '.PP..CCPP..PPCC.',
      '.PPPPP....CCCCC.',
      '..PPPP....CCCC..',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  moon: {
    palette: { Y: '#FDE047', L: '#FEF9C3', P: '#C084FC' },
    grid: [
      '................',
      '.....YYYYY......',
      '...YYLLLLYY.....',
      '..YYLLL.........',
      '.YYLL...........',
      '.YLL.......P....',
      '.YLL......PPP...',
      '.YLL.......P....',
      '.YLL............',
      '..YYLLL.........',
      '...YYLLLLYY.....',
      '.....YYYYYY.....',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  sun: {
    palette: { Y: '#FACC15', L: '#FEF9C3', O: '#F97316' },
    grid: [
      '.......OO.......',
      '..O....YY....O..',
      '...O..YYYY..O...',
      '....YYYYYYYY....',
      '...YYLLLLLLYY...',
      '...YLLLLLLLYY...',
      'OO.YLLLLLLLYY.OO',
      'YY.YLLLLLLLYY.YY',
      '...YYYYYYYYYY...',
      '....YYOOOOYY....',
      '...O..YYYY..O...',
      '..O....YY....O..',
      '.......OO.......',
      '................',
      '................',
      '................'
    ]
  },
  globe: {
    palette: { B: '#0284C7', C: '#38BDF8', G: '#22C55E', L: '#86EFAC' },
    grid: [
      '................',
      '.....BBBBBB.....',
      '...BBCCGGCCBB...',
      '..BCCGGLLGGCCB..',
      '..BCCGGGGGGCCB..',
      '.BBCCCCCCGGCCBB.',
      '.BBCCCGGGCCCCBB.',
      '.BBCCGGLLGCCCBB.',
      '.BBCCCGGGCCCCBB.',
      '..BCCCCCCCCCCB..',
      '..BCCGGCCCCCCB..',
      '...BBCCCCCCBB...',
      '.....BBBBBB.....',
      '................',
      '................',
      '................'
    ]
  },
  gamepad: {
    palette: { D: '#1E1B4B', P: '#7C3AED', L: '#C084FC', C: '#22D3EE', R: '#EF4444' },
    grid: [
      '................',
      '................',
      '................',
      '...PPPPPPPPPP...',
      '..PLLLLLLLLLLP..',
      '..PLLL.PP.CCLP..',
      '..PL.PPPPP..RP..',
      '..PLLL.PP.CCLP..',
      '..PPDDDDDDDDPP..',
      '.PPDD......DDPP.',
      '.PPP........PPP.',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  wings: {
    palette: { W: '#F8FAFC', L: '#E9D5FF', P: '#A855F7' },
    grid: [
      '................',
      '.WW..........WW.',
      '.WWWL......LWWW.',
      '..WWWL....LWWW..',
      '..WWWWL..LWWWW..',
      '...WWPPLLPPWW...',
      '...WWPPLLPPWW...',
      '....WWPPPPWW....',
      '.....WWPPWW.....',
      '......WWWW......',
      '.......WW.......',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  halo: {
    palette: { Y: '#FDE047', L: '#FEF9C3', O: '#F59E0B', P: '#9333EA' },
    grid: [
      '................',
      '....YYYYYYYY....',
      '..YYLLLLLLLLYY..',
      '.YY..........YY.',
      '..YYOOOOOOOYY...',
      '....YYYYYYYY....',
      '................',
      '...PP......PP...',
      '...PPP....PPP...',
      '....PP....PP....',
      '.....P....P.....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  obsidian_plus: {
    palette: { D: '#13091F', M: '#2E1065', P: '#9333EA', L: '#E879F9', W: '#FAF5FF' },
    grid: [
      '................',
      '......DDDD......',
      '....DDMMMMDD....',
      '..DDMMLLLLMMDD..',
      '.DDMMLLPPPLMMDD.',
      '.DMMPPPPPPPPMMD.',
      '.DMPPLWWWWLPPDD.',
      '.DMPPPWWWWPPPDD.',
      '.DMPPPPWWPPPPDD.',
      '.DMMMPPPPPPMMDD.',
      '..DDMMLLLLMMDD..',
      '....DDMMMMDD....',
      '......DDDD......',
      '................',
      '................',
      '................'
    ]
  },
  amethyst: {
    palette: { W: '#FAF5FF', L: '#D8B4FE', P: '#9333EA', D: '#581C87' },
    grid: [
      '................',
      '........WW......',
      '.......WLLW.....',
      '....WW.LLPW.....',
      '...WLLWLPDD.....',
      '...WLPPLPD.WW...',
      '..WWPPPLP.WLLW..',
      '.WLLPPPPP.LLPW..',
      '.WLPPPPPPPLPD...',
      '.WPPPPPPPPDD....',
      '..DPPPPPPDD.....',
      '...DDDDDDD......',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  pickaxe: {
    palette: { C: '#38BDF8', L: '#BAE6FD', B: '#78350F', H: '#A16207' },
    grid: [
      '................',
      '....CCCCCCCC....',
      '..CCLLLLLLLLCC..',
      '.CCLLCCCCBBCC...',
      '.CC.....BHBC....',
      '.......BHB......',
      '......BHB.......',
      '.....BHB........',
      '....BHB.........',
      '...BHB..........',
      '..BHB...........',
      '.BHB............',
      '.BB.............',
      '................',
      '................',
      '................'
    ]
  },
  bow: {
    palette: { B: '#92400E', L: '#D97706', S: '#E2E8F0', R: '#EF4444' },
    grid: [
      '................',
      '.........BBBB...',
      '.......BBL..S...',
      '......BL....S...',
      '.....BL.....S...',
      '....BL......S...',
      '....BL....R.S...',
      '....BL...RRSS...',
      '....BL..R...S...',
      '.....BL.....S...',
      '......BL....S...',
      '.......BBL..S...',
      '.........BBBB...',
      '................',
      '................',
      '................'
    ]
  },
  ender_eye: {
    palette: { G: '#0F766E', L: '#14B8A6', C: '#5EEAD4', D: '#042F2E', W: '#CCFBF1' },
    grid: [
      '................',
      '.....GGGGGG.....',
      '...GGLLLLLLGG...',
      '..GLLCCCCCCLLG..',
      '..GLCCWWWWCCLG..',
      '.GLCCWWDDWWCCLG.',
      '.GLCCWDDDDWCCLG.',
      '.GLCCWDDDDWCCLG.',
      '.GLCCWWDDWWCCLG.',
      '..GLCCWWWWCCLG..',
      '..GLLCCCCCCLLG..',
      '...GGLLLLLLGG...',
      '.....GGGGGG.....',
      '................',
      '................',
      '................'
    ]
  }
}

let count = 0
for (const [id, def] of Object.entries(BADGES)) {
  const png = renderGrid(def.grid, def.palette, true)
  fs.writeFileSync(path.join(SRC_BADGES_DIR, `${id}.png`), png)
  fs.writeFileSync(path.join(MOD_BADGES_DIR, `${id}.png`), png)
  count++
}

console.log(`Generated ${count} crisp 16x16 pixel-art badge PNGs in src/assets/badges and mod resources.`)
