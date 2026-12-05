import { NextResponse } from 'next/server'
import { readInboundTransferNotification, verifyCircleWebhook } from '@/lib/circle-webhook'
import { recordInboundTransfer } from '@/lib/circle-inbound'
import { logServerError } from '@/lib/user-errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Circle sends a HEAD request to validate the endpoint when the webhook is created.
export async function HEAD() {
  return new Response(null, { status: 200 })
}

export async function GET() {
  return NextResponse.json({ ok: true })
}

export async function POST(request) {
  // The signature covers the exact bytes Circle sent, so the body is read as raw text.
  const rawBody = await request.text()
  const signature = request.headers.get('x-circle-signature')
  const keyId = request.headers.get('x-circle-key-id')
  let verified = false

  try {
    verified = await verifyCircleWebhook({ rawBody, signature, keyId })
  } catch (error) {
    logServerError('Circle webhook verification', error)
    // Circle retries on a non-2xx response, which is right for a temporary lookup failure.
    return NextResponse.json({ error: 'Could not verify the notification right now.' }, { status: 500 })
  }

  if (!verified) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 })
  }

  let body

  try {
    body = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ ok: true, ignored: 'invalid-json' })
  }

  const inbound = readInboundTransferNotification(body)

  if (inbound.skip) {
    return NextResponse.json({ ok: true, ignored: inbound.skip })
  }

  try {
    const result = await recordInboundTransfer(inbound)

    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    logServerError('Circle inbound transfer', error)

    return NextResponse.json({ error: 'Could not record the transfer right now.' }, { status: 500 })
  }
}
