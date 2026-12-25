import { NextResponse } from 'next/server'
import { del, head, put } from '@vercel/blob'
import crypto from 'crypto'
import {
  CORS_HEADERS,
  readUserRecord,
  verifySessionToken
} from '@/lib/authStore'

const SYNC_CORS_HEADERS: Record<string, string> = {
  ...CORS_HEADERS,
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS'
}

const MAX_SYNC_BYTES = 512 * 1024

function getSyncBlobPath(usernameLower: string): string {
  const seed = process.env.OBSIDIAN_AUTH_SECRET?.trim() || process.env.BLOB_READ_WRITE_TOKEN?.trim() || 'obsidian-local-dev'
  const digest = crypto
    .createHmac('sha256', seed)
    .update(`sync:${usernameLower}`)
    .digest('hex')
    .slice(0, 36)
  return `cloud-sync/s_${digest}.json`
}

async function authenticate(req: Request): Promise<{ ok: true; usernameLower: string } | { ok: false; res: NextResponse }> {
  const authHeader = req.headers.get('authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    return {
      ok: false,
      res: NextResponse.json({ ok: false, error: 'Token mancante.' }, { status: 401, headers: SYNC_CORS_HEADERS })
    }
  }
  const payload = verifySessionToken(token)
  if (!payload) {
    return {
      ok: false,
      res: NextResponse.json({ ok: false, error: 'Sessione scaduta o non valida.' }, { status: 401, headers: SYNC_CORS_HEADERS })
    }
  }
  const record = await readUserRecord(payload.ul)
  if (!record || record.tokenVersion !== payload.tv) {
    return {
      ok: false,
      res: NextResponse.json({ ok: false, error: 'Sessione revocata.' }, { status: 401, headers: SYNC_CORS_HEADERS })
    }
  }
  return { ok: true, usernameLower: payload.ul }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: SYNC_CORS_HEADERS })
}

export async function GET(req: Request) {
  try {
    const auth = await authenticate(req)
    if (!auth.ok) return auth.res

    const pathname = getSyncBlobPath(auth.usernameLower)
    try {
      const info = await head(pathname)
      if (!info || !info.url) {
        return NextResponse.json({ ok: true, bundle: null }, { status: 200, headers: SYNC_CORS_HEADERS })
      }
      const sep = info.url.includes('?') ? '&' : '?'
      const res = await fetch(`${info.url}${sep}ts=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) {
        return NextResponse.json({ ok: true, bundle: null }, { status: 200, headers: SYNC_CORS_HEADERS })
      }
      const bundle = await res.json()
      return NextResponse.json({ ok: true, bundle }, { status: 200, headers: SYNC_CORS_HEADERS })
    } catch {
      return NextResponse.json({ ok: true, bundle: null }, { status: 200, headers: SYNC_CORS_HEADERS })
    }
  } catch {
    return NextResponse.json({ ok: false, error: 'Errore lettura cloud sync.' }, { status: 500, headers: SYNC_CORS_HEADERS })
  }
}

export async function PUT(req: Request) {
  try {
    const auth = await authenticate(req)
    if (!auth.ok) return auth.res

    const rawText = await req.text()
    if (!rawText || rawText.length > MAX_SYNC_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Payload sync troppo grande (max 512 KB).' },
        { status: 413, headers: SYNC_CORS_HEADERS }
      )
    }

    let parsed: Record<string, unknown>
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>
    } catch {
      return NextResponse.json({ ok: false, error: 'JSON non valido.' }, { status: 400, headers: SYNC_CORS_HEADERS })
    }

    const pathname = getSyncBlobPath(auth.usernameLower)
    try {
      const existing = await head(pathname)
      if (existing?.url) {
        await del(existing.url)
      }
    } catch {
      // ignore missing blob
    }

    const body = JSON.stringify({
      ...parsed,
      schemaVersion: 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now()
    })

    await put(pathname, Buffer.from(body, 'utf8'), {
      access: 'public',
      addRandomSuffix: false,
      contentType: 'application/json',
      cacheControlMaxAge: 60
    })

    return NextResponse.json({ ok: true, bytes: body.length }, { status: 200, headers: SYNC_CORS_HEADERS })
  } catch {
    return NextResponse.json({ ok: false, error: 'Errore salvataggio cloud sync.' }, { status: 500, headers: SYNC_CORS_HEADERS })
  }
}
