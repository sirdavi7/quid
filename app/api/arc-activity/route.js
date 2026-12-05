import { NextResponse } from 'next/server'
import { createPublicClient, formatUnits, http, parseAbiItem } from 'viem'
import { arcTestnet, ARC_EXPLORER_URL, ARC_TESTNET_ID } from '@/lib/arc'
import { fetchIncomingUsdcTransfers } from '@/lib/arcscan'
import { lookupBlockNumber } from '@/lib/tx-block'
import { chains, chainOptions } from '@/lib/chains'
import { getServerRpcUrl } from '@/lib/server-rpc'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getSafeApiError, logServerError } from '@/lib/user-errors'
import { getQuidPageAliasesForAddresses, listPagesForOwner, listPaymentsForOwner, listWalletActivityForOwner, listWalletsForPage, setWalletActivityBlockNumber, upsertWalletActivityRecords } from '@/lib/store'

const transferEvent = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)')
const zeroAddress = '0x0000000000000000000000000000000000000000'

function createChainClient(option) {
  const chain = option.id === ARC_TESTNET_ID
    ? arcTestnet
    : chains.find((item) => item.id === option.id)
  const rpcUrl = getServerRpcUrl(option.id)

  if (!chain || !rpcUrl) {
    throw new Error(`${option.label} RPC is not configured.`)
  }

  return createPublicClient({
    chain,
    transport: http(rpcUrl)
  })
}

function getExplorerUrl(option, type, value) {
  const chain = chains.find((item) => item.id === option.id)
  const baseUrl = chain?.blockExplorers?.default?.url ?? (option.id === ARC_TESTNET_ID ? ARC_EXPLORER_URL : '')

  return baseUrl ? `${baseUrl}/${type}/${value}` : null
}

async function getIncomingTransferLogs({ chainClient, option, walletAddress }) {
  const latestBlock = await chainClient.getBlockNumber()
  const chunkSize = option.id === ARC_TESTNET_ID ? 75n : 400n
  const maxChunks = option.id === ARC_TESTNET_ID ? 10 : 8
  const logs = []

  for (let chunk = 0; chunk < maxChunks && logs.length < 12; chunk += 1) {
    const toBlock = latestBlock - BigInt(chunk) * chunkSize

    if (toBlock < 0n) {
      break
    }

    const fromBlock = toBlock > chunkSize ? toBlock - chunkSize + 1n : 0n

    try {
      const chunkLogs = await chainClient.getLogs({
        address: option.usdcAddress,
        event: transferEvent,
        args: { to: walletAddress },
        fromBlock,
        toBlock
      })

      logs.push(...chunkLogs)
    } catch (error) {
      const message = String(error.message ?? '').toLowerCase()

      if (message.includes('rate limit') || message.includes('defined limit') || message.includes('size too large')) {
        break
      }

      throw error
    }
  }

  return logs
}

// Arc is fast, so a fixed block window only covers a few minutes. Instead, read
// the explorer for everything received after the newest incoming transfer Quid
// has already recorded for this wallet, however long ago that was.
const CURSOR_SAFETY_MS = 10 * 60 * 1000

function newestRecordedIncomingMs(storedActivity, wallet, option) {
  let newest = null

  for (const activity of storedActivity) {
    const sameWallet = String(activity.toAddress ?? '').toLowerCase() === String(wallet.walletAddress).toLowerCase()
    const sameChain = String(activity.chain ?? '').toLowerCase() === String(option.label).toLowerCase()
    const time = Date.parse(activity.happenedAt)

    if (sameWallet && sameChain && Number.isFinite(time) && (newest === null || time > newest)) {
      newest = time
    }
  }

  return newest
}

async function indexArcTransfers({ option, wallet, page, knownTxHashes, storedActivity }) {
  const newest = newestRecordedIncomingMs(storedActivity, wallet, option)
  const { records: transfers } = await fetchIncomingUsdcTransfers({
    walletAddress: wallet.walletAddress,
    usdcAddress: option.usdcAddress,
    sinceMs: newest === null ? null : newest - CURSOR_SAFETY_MS
  })

  return transfers
    .filter((transfer) => !knownTxHashes.has(transfer.txHash))
    .map((transfer) => ({
      pageId: page.id,
      ownerId: page.ownerId,
      pageUsername: page.username,
      walletAddress: wallet.walletAddress,
      fromAddress: transfer.fromAddress,
      toAddress: transfer.toAddress,
      amount: transfer.amount,
      asset: 'USDC',
      chain: option.label,
      txHash: transfer.txHash,
      explorerUrl: getExplorerUrl(option, 'tx', transfer.txHash),
      source: sourceLabel(transfer.fromAddress),
      blockNumber: transfer.blockNumber,
      happenedAt: transfer.happenedAt
    }))
}

function sourceLabel(fromAddress) {
  return String(fromAddress ?? '').toLowerCase() === zeroAddress ? 'Faucet deposit' : 'Direct deposit'
}

function fallbackArcWallet(page) {
  if (!page?.walletAddress) {
    return null
  }

  const arc = chainOptions[0]

  return {
    pageId: page.id,
    ownerId: page.ownerId,
    pageUsername: page.username,
    walletId: page.walletId,
    walletAddress: page.walletAddress,
    walletBlockchain: page.walletBlockchain,
    walletAccountType: page.walletAccountType,
    chainId: arc.id,
    chainLabel: arc.label,
    gatewayName: arc.gatewayName,
    usdcAddress: arc.usdcAddress,
    mocked: page.walletMocked
  }
}

async function getReceiveWallets(page) {
  const wallets = await listWalletsForPage(page.id)
  const arcWallet = fallbackArcWallet(page)

  if (arcWallet && !wallets.some((wallet) => wallet.chainId === arcWallet.chainId)) {
    return [arcWallet, ...wallets]
  }

  return wallets
}

function paymentTxHash(payment) {
  return payment.txHash || payment.explorerUrl?.split('/tx/')[1]
}

function isSyntheticBalanceRecord(activity) {
  const source = String(activity.source ?? '').toLowerCase()
  const txHash = String(activity.txHash ?? '').toLowerCase()

  return source.includes('balance sync') || source.includes('source not identified') || txHash.startsWith('balance-sync-')
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}))
    // Background checks only look at the Arc wallet, so other chains' RPCs are not hit every minute.
    const quick = body?.quick === true
    const supabase = createSupabaseServerClient()
    const { data } = await supabase.auth.getUser()
    const user = data.user

    if (!user) {
      return NextResponse.json({ error: 'Sign in to sync wallet activity.' }, { status: 401 })
    }

    const pages = await listPagesForOwner(user.id)
    const page = pages[0]

    if (!page) {
      return NextResponse.json({ activities: [] })
    }

    if (page.walletMocked) {
      return NextResponse.json({ activities: [], synced: 0 })
    }

    const wallets = await getReceiveWallets(page)
    const payments = await listPaymentsForOwner(user.id, 100)
    const checkoutTxHashes = new Set(
      payments
        .map(paymentTxHash)
        .filter(Boolean)
        .map((hash) => hash.toLowerCase())
    )
    const storedActivity = await listWalletActivityForOwner(user.id, 500)
    const knownTxHashes = new Set([
      ...checkoutTxHashes,
      ...storedActivity.map((activity) => String(activity.txHash ?? '').toLowerCase()).filter(Boolean)
    ])
    const warnings = []
    const records = []

    for (const wallet of quick ? wallets.filter((item) => item.chainId === ARC_TESTNET_ID) : wallets) {
      const option = chainOptions.find((item) => item.id === wallet.chainId)

      if (!option?.usdcAddress || !wallet.walletAddress) {
        continue
      }

      if (option.id === ARC_TESTNET_ID) {
        try {
          records.push(...await indexArcTransfers({ option, wallet, page, knownTxHashes, storedActivity }))
          continue
        } catch (error) {
          // If the explorer is unavailable, fall back to the recent-blocks check below.
          logServerError(`Arc explorer history ${option.label}`, error)
        }
      }

      try {
        const chainClient = createChainClient(option)
        const logs = await getIncomingTransferLogs({
          chainClient,
          option,
          walletAddress: wallet.walletAddress
        })
        const recentLogs = logs
          .filter((log) => !checkoutTxHashes.has(log.transactionHash.toLowerCase()))
          .sort((a, b) => Number(b.blockNumber - a.blockNumber))
          .slice(0, 8)
        const blocks = await Promise.all(
          recentLogs.map((log) => chainClient.getBlock({ blockNumber: log.blockNumber }))
        )

        records.push(...recentLogs.map((log, index) => ({
          pageId: page.id,
          ownerId: page.ownerId,
          pageUsername: page.username,
          walletAddress: wallet.walletAddress,
          fromAddress: log.args.from,
          toAddress: log.args.to,
          amount: formatUnits(log.args.value, 6),
          asset: 'USDC',
          chain: option.label,
          txHash: log.transactionHash,
          explorerUrl: getExplorerUrl(option, 'tx', log.transactionHash),
          source: sourceLabel(log.args.from),
          blockNumber: log.blockNumber.toString(),
          happenedAt: new Date(Number(blocks[index].timestamp) * 1000).toISOString()
        })))
      } catch (error) {
        logServerError(`Wallet activity scan ${option.label}`, error)
        warnings.push(getSafeApiError(error, { chainLabel: option.label, nativeSymbol: option.nativeSymbol, fallback: `Latest ${option.label} activity could not be refreshed. Saved wallet transactions are still shown below.` }))
      }
    }

    await upsertWalletActivityRecords(records)

    // Transfers saved by the webhook can lack a block number. Fill in a few per sync.
    // The quick background check stays on Arc so other chains' RPCs are not hit every minute.
    const missingBlock = storedActivity
      .map((activity) => ({
        activity,
        option: chainOptions.find((item) => item.label.toLowerCase() === String(activity.chain ?? '').toLowerCase())
      }))
      .filter(({ activity, option }) => (
        option &&
        (!quick || option.id === ARC_TESTNET_ID) &&
        (activity.blockNumber === null || activity.blockNumber === undefined) &&
        /^0x[0-9a-f]{64}$/i.test(activity.txHash ?? '')
      ))
      .slice(0, 5)

    await Promise.all(missingBlock.map(async ({ activity, option }) => {
      try {
        const blockNumber = await lookupBlockNumber(activity.txHash, option)

        if (blockNumber) {
          await setWalletActivityBlockNumber(user.id, activity.txHash, blockNumber)
        }
      } catch (error) {
        logServerError('Wallet activity block number', error)
      }
    }))

    // A wallet balance delta is not proof of a transaction's sender or route.
    // Show only indexed transfers and Quid-recorded operations in activity.
    const activities = (await listWalletActivityForOwner(user.id, 30))
      .filter((activity) => !isSyntheticBalanceRecord(activity))
    const addressAliases = await getQuidPageAliasesForAddresses(
      activities.flatMap((activity) => [activity.fromAddress, activity.toAddress])
    )

    return NextResponse.json({
      activities,
      addressAliases,
      synced: records.length,
      warning: warnings.length ? warnings.join('; ') : null
    })
  } catch (error) {
    const message = String(error.message ?? '')

    if (message.toLowerCase().includes('rate limit') || message.toLowerCase().includes('defined limit')) {
      return NextResponse.json({ error: 'Wallet activity is rate limited right now. Saved wallet activity will still appear.' }, { status: 429 })
    }

    logServerError('Wallet activity sync', error)
    return NextResponse.json({ error: getSafeApiError(error, { fallback: 'Wallet activity is unavailable right now. Saved transactions will remain visible.' }) }, { status: 500 })
  }
}
