import { NextResponse } from 'next/server'
import {
  CORS_HEADERS,
  hashPassword,
  readUserRecord,
  signSessionToken,
  toPublicUser,
  validatePassword,
  validateUsername,
  verifyPassword,
  verifySessionToken,
  writeUserRecord
} from '@/lib/authStore'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      username?: unknown
      currentPassword?: unknown
      newPassword?: unknown
    } | null

    const authHeader = req.headers.get('authorization') || ''
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    const tokenPayload = bearerToken ? verifySessionToken(bearerToken) : null

    const requestedUsername = validateUsername(body?.username) || tokenPayload?.u || null
    if (!requestedUsername) {
      return NextResponse.json(
        { ok: false, error: 'Specifica uno username valido.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : ''
    if (!currentPassword) {
      return NextResponse.json(
        { ok: false, error: 'Inserisci la password attuale per confermare il cambio.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const newPassword = validatePassword(body?.newPassword)
    if (!newPassword) {
      return NextResponse.json(
        { ok: false, error: 'La nuova password deve contenere almeno 6 caratteri.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { ok: false, error: 'La nuova password deve essere diversa da quella attuale.' },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const record = await readUserRecord(requestedUsername)
    if (!record) {
      return NextResponse.json(
        { ok: false, error: 'Account non trovato.' },
        { status: 404, headers: CORS_HEADERS }
      )
    }

    if (!verifyPassword(currentPassword, record.salt, record.passwordHash)) {
      return NextResponse.json(
        { ok: false, error: 'La password attuale non e corretta.' },
        { status: 401, headers: CORS_HEADERS }
      )
    }

    const { salt, hash } = hashPassword(newPassword)
    record.salt = salt
    record.passwordHash = hash
    record.tokenVersion = (record.tokenVersion || 1) + 1
    record.updatedAt = Date.now()

    await writeUserRecord(record)
    const token = signSessionToken(record)

    return NextResponse.json(
      {
        ok: true,
        token,
        user: toPublicUser(record),
        message: 'Password aggiornata con successo.'
      },
      { status: 200, headers: CORS_HEADERS }
    )
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Errore interno durante il cambio password.' },
      { status: 500, headers: CORS_HEADERS }
    )
  }
}
