import { NextResponse } from 'next/server'
import { CORS_HEADERS } from '@/lib/authStore'
import { fetchAllReleases } from '@/lib/releases'

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET() {
  const releases = await fetchAllReleases(15)
  if (releases.length === 0) {
    return NextResponse.json(
      { ok: false, error: 'Impossibile recuperare gli aggiornamenti da GitHub.' },
      { status: 502, headers: CORS_HEADERS }
    )
  }
  return NextResponse.json(
    { ok: true, latest: releases[0], releases },
    {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60'
      }
    }
  )
}
