import { createPublicClient, http } from 'viem'
import { ARC_TESTNET_ID, arcTestnet } from '@/lib/arc'
import { fetchTransactionBlockNumber } from '@/lib/arcscan'
import { chains } from '@/lib/chains'
import { getServerRpcUrl } from '@/lib/server-rpc'

const RPC_TIMEOUT_MS = 6000

// Finds the block a transaction was included in. Returns null when it cannot be found
// right now, so callers can leave the field empty and try again later.
export async function lookupBlockNumber(txHash, option) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(String(txHash ?? '')) || !option) {
    return null
  }

  // Arc has an explorer API that answers without touching the chain RPC.
  if (option.id === ARC_TESTNET_ID) {
    return fetchTransactionBlockNumber(txHash)
  }

  const chain = chains.find((item) => item.id === option.id)
  const rpcUrl = getServerRpcUrl(option.id)

  if (!chain || !rpcUrl) {
    return null
  }

  try {
    const client = createPublicClient({
      chain: option.id === ARC_TESTNET_ID ? arcTestnet : chain,
      transport: http(rpcUrl, { timeout: RPC_TIMEOUT_MS, retryCount: 0 })
    })
    const receipt = await client.getTransactionReceipt({ hash: txHash })

    return receipt?.blockNumber === undefined || receipt?.blockNumber === null
      ? null
      : receipt.blockNumber.toString()
  } catch {
    return null
  }
}
