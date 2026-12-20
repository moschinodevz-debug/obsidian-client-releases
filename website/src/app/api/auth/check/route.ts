import { NextResponse } from 'next/server'
import { CORS_HEADERS, readUserRecord, validateUsername } from '@/lib/authStore'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const username = validateUsername(searchParams.get('username'))
    if (!username) {
      return NextResponse.json(
        { ok: false, exists: false, error: 'Username non valido.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }
    const existing = await readUserRecord(username)
    return NextResponse.json(
      { ok: true, exists: Boolean(existing), username: existing?.username ?? username },
      { status: 200, headers: CORS_HEADERS }
    )
  } catch {
    return NextResponse.json(
      { ok: false, exists: false, error: 'Verifica non disponibile.' },
      { status: 500, headers: CORS_HEADERS }
    )
  }
}
