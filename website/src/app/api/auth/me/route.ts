import { NextResponse } from 'next/server'
import {
  CORS_HEADERS,
  readUserRecord,
  toPublicUser,
  verifySessionToken
} from '@/lib/authStore'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!token) {
      return NextResponse.json(
        { ok: false, error: 'Token mancante.' },
        { status: 401, headers: CORS_HEADERS }
      )
    }

    const payload = verifySessionToken(token)
    if (!payload) {
      return NextResponse.json(
        { ok: false, error: 'Sessione scaduta o non valida.' },
        { status: 401, headers: CORS_HEADERS }
      )
    }

    const record = await readUserRecord(payload.ul)
    if (!record || record.tokenVersion !== payload.tv) {
      return NextResponse.json(
        { ok: false, error: 'Sessione revocata. Effettua nuovamente il login.' },
        { status: 401, headers: CORS_HEADERS }
      )
    }

    return NextResponse.json(
      { ok: true, user: toPublicUser(record) },
      { status: 200, headers: CORS_HEADERS }
    )
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Errore verifica sessione.' },
      { status: 500, headers: CORS_HEADERS }
    )
  }
}
