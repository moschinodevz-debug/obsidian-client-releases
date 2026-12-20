import { NextResponse } from 'next/server'
import {
  CORS_HEADERS,
  hashPassword,
  readUserRecord,
  signSessionToken,
  toPublicUser,
  validateOptionalEmail,
  validatePassword,
  validateUsername,
  writeUserRecord,
  type StoredUserRecord
} from '@/lib/authStore'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      username?: unknown
      password?: unknown
      email?: unknown
    } | null

    const username = validateUsername(body?.username)
    if (!username) {
      return NextResponse.json(
        { ok: false, error: 'Username non valido: usa 3-16 caratteri (lettere, numeri o _).' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const password = validatePassword(body?.password)
    if (!password) {
      return NextResponse.json(
        { ok: false, error: 'La password deve contenere almeno 6 caratteri.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const emailCheck = validateOptionalEmail(body?.email)
    if (!emailCheck.ok) {
      return NextResponse.json(
        { ok: false, error: 'Indirizzo email non valido.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const existing = await readUserRecord(username)
    if (existing) {
      return NextResponse.json(
        { ok: false, error: `L'username "${existing.username}" e gia registrato. Usa la scheda Accedi.` },
        { status: 409, headers: CORS_HEADERS }
      )
    }

    const { salt, hash } = hashPassword(password)
    const now = Date.now()
    const record: StoredUserRecord = {
      username,
      usernameLower: username.toLowerCase(),
      email: emailCheck.email,
      salt,
      passwordHash: hash,
      tokenVersion: 1,
      createdAt: now,
      updatedAt: now
    }

    await writeUserRecord(record)
    const token = signSessionToken(record)

    return NextResponse.json(
      { ok: true, token, user: toPublicUser(record) },
      { status: 201, headers: CORS_HEADERS }
    )
  } catch (err) {
    console.error('[auth/register]', err instanceof Error ? err.message : String(err))
    return NextResponse.json(
      { ok: false, error: 'Errore interno durante la registrazione.' },
      { status: 500, headers: CORS_HEADERS }
    )
  }
}
