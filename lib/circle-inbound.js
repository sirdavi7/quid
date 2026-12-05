import { normalizeEvmAddress } from '@/lib/address-aliases'
import { ARC_TESTNET_ID } from '@/lib/arc'
import { fetchTransactionBlockNumber } from '@/lib/arcscan'
import { chainOptions } from '@/lib/chains'
import { getCircleTokenSymbol, getExplorerUrlForChain } from '@/lib/circleWallets'
import {
  getPageAndWalletByCircleWalletId,
  hasPendingCheckoutForAmount,
  paymentExistsForTxHash,
  upsertWalletActivityRecords
} from '@/lib/store'

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'
const PENDING_CHECKOUT_WINDOW_MS = 30 * 60 * 1000

function resolveChain(match, blockchain) {
  const chainId = match.wallet?.chainId ?? ARC_TESTNET_ID
  const option = chainOptions.find((item) => item.id === chainId)

  if (!option) {
    return null
  }

  // The Circle wallet decides the chain. A notification naming a different chain is ignored.
  if (blockchain && option.circleBlockchain !== blockchain) {
    return null
  }

  return option
}

// Saves one completed incoming USDC transfer as a wallet transaction. It is safe to call
// repeatedly for the same transfer: the transaction hash is unique, so repeats add nothing.
export async function recordInboundTransfer(inbound, deps = {}) {
  const {
    findOwner = getPageAndWalletByCircleWalletId,
    tokenSymbol = getCircleTokenSymbol,
    paymentExists = paymentExistsForTxHash,
    pendingCheckout = hasPendingCheckoutForAmount,
    saveActivity = upsertWalletActivityRecords,
    blockLookup = fetchTransactionBlockNumber
  } = deps

  const match = await findOwner(inbound.walletId)

  if (!match) {
    return { recorded: 0, skipped: 'unknown-wallet' }
  }

  const option = resolveChain(match, inbound.blockchain)

  if (!option) {
    return { recorded: 0, skipped: 'unsupported-chain' }
  }

  const walletAddress = match.wallet?.walletAddress ?? match.page.walletAddress
  const toAddress = normalizeEvmAddress(inbound.toAddress)
  const fromAddress = normalizeEvmAddress(inbound.fromAddress)

  if (!toAddress || toAddress !== normalizeEvmAddress(walletAddress)) {
    return { recorded: 0, skipped: 'wrong-destination' }
  }

  if (fromAddress && fromAddress === toAddress) {
    return { recorded: 0, skipped: 'self-transfer' }
  }

  if ((await tokenSymbol(inbound.tokenId)) !== 'USDC') {
    return { recorded: 0, skipped: 'not-usdc' }
  }

  const amount = Number(inbound.amount)

  if (!Number.isFinite(amount) || amount <= 0) {
    return { recorded: 0, skipped: 'invalid-amount' }
  }

  // Checkout payments are recorded by the checkout flow; leave those to it.
  if (await paymentExists(match.page.ownerId, inbound.txHash)) {
    return { recorded: 0, skipped: 'checkout-payment' }
  }

  const since = new Date(Date.now() - PENDING_CHECKOUT_WINDOW_MS).toISOString()

  if (await pendingCheckout(match.page.ownerId, amount, since)) {
    return { recorded: 0, skipped: 'pending-checkout' }
  }

  // Circle's notification may not carry the block number. Look it up when it is missing;
  // if the explorer has not indexed the transaction yet, the next dashboard sync fills it in.
  const blockNumber = inbound.blockNumber ?? (
    option.id === ARC_TESTNET_ID ? await blockLookup(inbound.txHash).catch(() => null) : null
  )

  const inserted = await saveActivity([{
    pageId: match.page.id,
    ownerId: match.page.ownerId,
    pageUsername: match.page.username,
    walletAddress,
    fromAddress: inbound.fromAddress,
    toAddress: inbound.toAddress,
    amount: amount.toFixed(6),
    asset: 'USDC',
    chain: option.label,
    txHash: inbound.txHash,
    explorerUrl: getExplorerUrlForChain(option.id, inbound.txHash),
    source: fromAddress === ZERO_ADDRESS ? 'Faucet deposit' : 'Direct deposit',
    blockNumber,
    happenedAt: inbound.happenedAt
  }])

  return { recorded: inserted.length, skipped: inserted.length ? null : 'already-recorded' }
}
