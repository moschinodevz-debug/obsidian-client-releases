import { NextResponse } from 'next/server'
import { CORS_HEADERS } from '@/lib/authStore'
import { fetchLatestRelease } from '@/lib/releases'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET() {
  const release = await fetchLatestRelease()
  if (!release) {
    return NextResponse.json(
      { ok: false, error: 'Impossibile recuperare l\'ultima release da GitHub.' },
      { status: 502, headers: CORS_HEADERS }
    )
  }
  return NextResponse.json(
    { ok: true, ...release },
    {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300'
      }
    }
  )
}
