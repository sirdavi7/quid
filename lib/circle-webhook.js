import { createPublicKey, createVerify } from 'node:crypto'

const CIRCLE_API_BASE = 'https://api.circle.com'
const KEY_ID_PATTERN = /^[0-9a-fA-F-]{36}$/
const publicKeyCache = new Map()

// Circle signs every v2 webhook with ECDSA SHA-256. The public key for a key id never
// changes, so it is fetched once per key id and kept for the life of the server instance.
async function getCirclePublicKey(keyId, fetchImpl = fetch) {
  if (!KEY_ID_PATTERN.test(keyId)) {
    return null
  }

  const cached = publicKeyCache.get(keyId)

  if (cached) {
    return cached
  }

  const apiKey = process.env.CIRCLE_API_KEY

  if (!apiKey) {
    throw new Error('Circle API key is required to verify webhooks.')
  }

  const response = await fetchImpl(`${CIRCLE_API_BASE}/v2/notifications/publicKey/${keyId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(8000)
  })

  // An unknown key id means the request did not come from Circle.
  if (response.status >= 400 && response.status < 500) {
    return null
  }

  if (!response.ok) {
    throw new Error(`Circle public key lookup failed (${response.status}).`)
  }

  const payload = await response.json()
  const encoded = payload?.data?.publicKey

  if (!encoded) {
    throw new Error('Circle did not return a webhook public key.')
  }

  const key = createPublicKey({
    key: Buffer.from(encoded, 'base64'),
    format: 'der',
    type: 'spki'
  })

  publicKeyCache.set(keyId, key)

  return key
}

// Returns true only when the signature matches the raw request body. It throws when the
// public key cannot be fetched, so the caller can ask Circle to retry later.
export async function verifyCircleWebhook({ rawBody, signature, keyId, getPublicKey = getCirclePublicKey }) {
  if (!rawBody || !signature || !keyId) {
    return false
  }

  const key = await getPublicKey(keyId)

  if (!key) {
    return false
  }

  try {
    const verifier = createVerify('SHA256')
    verifier.update(rawBody)

    return verifier.verify(key, signature, 'base64')
  } catch {
    return false
  }
}

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '')
}

// Reads a transactions.inbound notification. Circle can send the same event more than once
// and out of order, so only the finished COMPLETE state is acted on.
export function readInboundTransferNotification(body) {
  if (body?.notificationType !== 'transactions.inbound') {
    return { skip: 'ignored-type' }
  }

  const transaction = body.notification?.transaction ?? body.notification

  if (!transaction || typeof transaction !== 'object') {
    return { skip: 'missing-transaction' }
  }

  const state = String(transaction.state ?? '').toUpperCase()

  if (state !== 'COMPLETE' && state !== 'COMPLETED') {
    return { skip: 'not-complete' }
  }

  if (transaction.transactionType && String(transaction.transactionType).toUpperCase() !== 'INBOUND') {
    return { skip: 'not-inbound' }
  }

  const amount = Array.isArray(transaction.amounts) ? transaction.amounts[0] : transaction.amount
  const txHash = firstValue(transaction.txHash, transaction.transactionHash)

  if (!transaction.walletId || !txHash || !amount) {
    return { skip: 'missing-fields' }
  }

  return {
    circleTransactionId: transaction.id ?? null,
    walletId: String(transaction.walletId),
    tokenId: firstValue(transaction.tokenId, transaction.token?.id) ?? null,
    blockchain: transaction.blockchain ?? null,
    fromAddress: firstValue(transaction.sourceAddress) ?? null,
    toAddress: firstValue(transaction.destinationAddress) ?? null,
    amount: String(amount),
    txHash: String(txHash).toLowerCase(),
    blockNumber: firstValue(transaction.blockHeight, transaction.blockNumber) ?? null,
    happenedAt: firstValue(transaction.firstConfirmDate, transaction.updateDate, transaction.createDate, body.timestamp) ?? new Date().toISOString()
  }
}
