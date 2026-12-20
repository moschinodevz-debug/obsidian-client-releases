import { NextResponse } from 'next/server'
import {
  CORS_HEADERS,
  readUserRecord,
  signSessionToken,
  toPublicUser,
  validateUsername,
  verifyPassword
} from '@/lib/authStore'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      username?: unknown
      password?: unknown
    } | null

    const username = validateUsername(body?.username)
    const password = typeof body?.password === 'string' ? body.password : ''

    if (!username || !password) {
      return NextResponse.json(
        { ok: false, error: 'Inserisci username e password validi.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const record = await readUserRecord(username)
    if (!record || !verifyPassword(password, record.salt, record.passwordHash)) {
      return NextResponse.json(
        { ok: false, error: 'Username o password non validi.' },
        { status: 401, headers: CORS_HEADERS }
      )
    }

    const token = signSessionToken(record)
    return NextResponse.json(
      { ok: true, token, user: toPublicUser(record) },
      { status: 200, headers: CORS_HEADERS }
    )
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Errore interno durante il login.' },
      { status: 500, headers: CORS_HEADERS }
    )
  }
}
