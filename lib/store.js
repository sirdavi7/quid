import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { normalizeEvmAddress } from '@/lib/address-aliases'

function toPage(row) {
  if (!row) {
    return null
  }

  return {
    id: row.id,
    name: row.name,
    username: row.username,
    headline: row.headline,
    note: row.note ?? '',
    walletId: row.wallet_id,
    walletAddress: row.wallet_address,
    walletBlockchain: row.wallet_blockchain,
    walletAccountType: row.wallet_account_type,
    walletMocked: row.wallet_mocked,
    ownerId: row.owner_id,
    ownerEmail: null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function toPayment(row) {
  if (!row) {
    return null
  }

  return {
    id: row.id,
    pageId: row.page_id,
    ownerId: row.owner_id,
    pageUsername: row.page_username,
    payerAddress: row.payer_address,
    recipientAddress: row.recipient_address,
    amount: row.amount,
    asset: row.asset,
    sourceChain: row.source_chain,
    destinationChain: row.destination_chain,
    txHash: row.tx_hash,
    explorerUrl: row.explorer_url,
    status: row.status,
    kind: row.kind,
    operation: row.operation ?? 'checkout',
    circleTransactionId: row.circle_transaction_id,
    gatewayTransferId: row.gateway_transfer_id,
    circleState: row.circle_state,
    blockNumber: row.block_number,
    failureReason: row.failure_reason,
    feeEvidence: Array.isArray(row.fee_evidence) ? row.fee_evidence : [],
    note: row.note ?? '',
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at,
    updatedAt: row.updated_at
  }
}

function toWalletActivity(row) {
  if (!row) {
    return null
  }

  return {
    id: row.id,
    pageId: row.page_id,
    ownerId: row.owner_id,
    pageUsername: row.page_username,
    walletAddress: row.wallet_address,
    fromAddress: row.from_address,
    toAddress: row.to_address,
    amount: row.amount,
    asset: row.asset,
    chain: row.chain,
    txHash: row.tx_hash,
    explorerUrl: row.explorer_url,
    source: row.source,
    blockNumber: row.block_number,
    happenedAt: row.happened_at,
    createdAt: row.created_at
  }
}

function toPageWallet(row) {
  if (!row) {
    return null
  }

  return {
    id: row.id,
    pageId: row.page_id,
    ownerId: row.owner_id,
    pageUsername: row.page_username,
    walletId: row.wallet_id,
    walletAddress: row.wallet_address,
    walletBlockchain: row.wallet_blockchain,
    walletAccountType: row.wallet_account_type,
    chainId: Number(row.chain_id),
    chainLabel: row.chain_label,
    gatewayName: row.gateway_name,
    usdcAddress: row.usdc_address,
    mocked: row.mocked,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function toGatewayWallet(row) {
  if (!row) {
    return null
  }

  return {
    id: row.id,
    pageId: row.page_id,
    ownerId: row.owner_id,
    pageUsername: row.page_username,
    walletId: row.wallet_id,
    walletAddress: row.wallet_address,
    walletBlockchain: row.wallet_blockchain,
    walletAccountType: row.wallet_account_type,
    mocked: row.mocked,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function toRow(data) {
  return {
    name: data.name,
    username: data.username,
    headline: data.headline,
    note: data.note ?? '',
    wallet_id: data.walletId,
    wallet_address: data.walletAddress,
    wallet_blockchain: data.walletBlockchain,
    wallet_account_type: data.walletAccountType,
    wallet_mocked: data.walletMocked,
    owner_id: data.ownerId
  }
}

function toPaymentRow(data) {
  return {
    page_id: data.pageId,
    owner_id: data.ownerId,
    page_username: data.pageUsername,
    payer_address: data.payerAddress ?? null,
    recipient_address: data.recipientAddress,
    amount: data.amount,
    asset: data.asset ?? 'USDC',
    source_chain: data.sourceChain ?? 'Arc Testnet',
    destination_chain: data.destinationChain ?? 'Arc Testnet',
    tx_hash: data.txHash ?? null,
    explorer_url: data.explorerUrl ?? null,
    status: data.status ?? 'submitted',
    kind: data.kind ?? 'incoming',
    operation: data.operation ?? 'checkout',
    circle_transaction_id: data.circleTransactionId ?? null,
    gateway_transfer_id: data.gatewayTransferId ?? null,
    circle_state: data.circleState ?? null,
    block_number: data.blockNumber ?? null,
    failure_reason: data.failureReason ?? null,
    fee_evidence: Array.isArray(data.feeEvidence) ? data.feeEvidence : [],
    confirmed_at: data.confirmedAt ?? null,
    note: data.note ?? ''
  }
}

function toWalletActivityRow(data) {
  return {
    page_id: data.pageId,
    owner_id: data.ownerId,
    page_username: data.pageUsername,
    wallet_address: data.walletAddress,
    from_address: data.fromAddress ?? null,
    to_address: data.toAddress,
    amount: data.amount,
    asset: data.asset ?? 'USDC',
    chain: data.chain ?? 'Arc Testnet',
    tx_hash: data.txHash,
    explorer_url: data.explorerUrl,
    source: data.source ?? 'Direct deposit',
    block_number: data.blockNumber ?? null,
    happened_at: data.happenedAt ?? new Date().toISOString()
  }
}

function toPageWalletRow(data) {
  return {
    page_id: data.pageId,
    owner_id: data.ownerId,
    page_username: data.pageUsername,
    wallet_id: data.walletId,
    wallet_address: data.walletAddress,
    wallet_blockchain: data.walletBlockchain,
    wallet_account_type: data.walletAccountType ?? 'EOA',
    chain_id: data.chainId,
    chain_label: data.chainLabel,
    gateway_name: data.gatewayName,
    usdc_address: data.usdcAddress,
    mocked: data.mocked ?? false
  }
}

function toGatewayWalletRow(data) {
  return {
    page_id: data.pageId,
    owner_id: data.ownerId,
    page_username: data.pageUsername,
    wallet_id: data.walletId,
    wallet_address: data.walletAddress,
    wallet_blockchain: data.walletBlockchain,
    wallet_account_type: data.walletAccountType ?? 'EOA',
    mocked: data.mocked ?? false
  }
}

function getSupabase() {
  return createSupabaseServerClient()
}

export async function listPages() {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('quid_pages')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return data.map(toPage)
}

export async function listPagesForOwner(ownerId) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_pages')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return data.map(toPage)
}

export async function getPageForOwner(ownerId) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_pages')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  return toPage(data)
}

export async function getPage(username) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_pages')
    .select('*')
    .eq('username', String(username).toLowerCase())
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  return toPage(data)
}

export async function createPage(data) {
  const username = data.username.toLowerCase().trim()
  const supabase = getSupabase()
  const { data: row, error } = await supabase
    .from('quid_pages')
    .insert(toRow({ ...data, username }))
    .select('*')
    .single()

  if (error) {
    if (error.code === '23505') {
      if (error.message.includes('owner')) {
        throw new Error('This account already has a Quid page.')
      }

      throw new Error('Username already taken.')
    }

    throw new Error(error.message)
  }

  return toPage(row)
}

export async function updatePageForOwner(ownerId, username, data) {
  const updates = {
    name: String(data.name ?? '').trim(),
    headline: String(data.headline ?? '').trim(),
    note: String(data.note ?? '').trim()
  }

  if (!updates.name || !updates.headline) {
    throw new Error('Display name and headline are required.')
  }

  const supabase = getSupabase()
  const { data: row, error } = await supabase
    .from('quid_pages')
    .update(updates)
    .eq('owner_id', ownerId)
    .eq('username', String(username).toLowerCase())
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return toPage(row)
}

export async function upsertPageWalletRecords(records) {
  if (!records.length) {
    return []
  }

  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_page_wallets')
    .upsert(records.map(toPageWalletRow), {
      onConflict: 'page_id,chain_id'
    })
    .select('*')

  if (error) {
    if (error.message.includes('quid_page_wallets')) {
      return []
    }

    throw new Error(error.message)
  }

  return (data ?? []).map(toPageWallet)
}

export async function listWalletsForPage(pageId) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_page_wallets')
    .select('*')
    .eq('page_id', pageId)
    .order('chain_label', { ascending: true })

  if (error) {
    if (error.message.includes('quid_page_wallets')) {
      return []
    }

    throw new Error(error.message)
  }

  return (data ?? []).map(toPageWallet)
}

async function listPageAliasesForAddresses(table, usernameColumn, addresses) {
  const supabase = createSupabaseAdminClient()
  const aliases = {}
  const batches = []

  for (let index = 0; index < addresses.length; index += 25) {
    batches.push(addresses.slice(index, index + 25))
  }

  const results = await Promise.all(batches.map(async (batch) => {
    const filter = batch.map((address) => `wallet_address.ilike.${address}`).join(',')
    return supabase.from(table).select(`${usernameColumn}, wallet_address`).or(filter)
  }))

  for (const { data, error } of results) {
    if (error) {
      if (error.message.includes(table)) {
        continue
      }

      throw new Error(error.message)
    }

    for (const row of data ?? []) {
      const address = normalizeEvmAddress(row.wallet_address)
      const username = String(row[usernameColumn] ?? '').trim().toLowerCase()

      if (address && username && !aliases[address]) {
        aliases[address] = username
      }
    }
  }

  return aliases
}

export async function getQuidPageAliasesForAddresses(addresses) {
  const normalizedAddresses = [...new Set(addresses.map(normalizeEvmAddress).filter(Boolean))]

  if (!normalizedAddresses.length) {
    return {}
  }

  const [pageAliases, chainWalletAliases] = await Promise.all([
    listPageAliasesForAddresses('quid_pages', 'username', normalizedAddresses),
    listPageAliasesForAddresses('quid_page_wallets', 'page_username', normalizedAddresses)
  ])

  return { ...chainWalletAliases, ...pageAliases }
}

// Finds the Quid page (and chain wallet, when it is one) that owns a Circle wallet id.
export async function getPageAndWalletByCircleWalletId(circleWalletId) {
  const supabase = createSupabaseAdminClient()
  const { data: walletRow, error: walletError } = await supabase
    .from('quid_page_wallets')
    .select('*')
    .eq('wallet_id', circleWalletId)
    .limit(1)
    .maybeSingle()

  if (walletError && !walletError.message.includes('quid_page_wallets')) {
    throw new Error(walletError.message)
  }

  if (walletRow) {
    const { data: pageRow, error: pageError } = await supabase
      .from('quid_pages')
      .select('*')
      .eq('id', walletRow.page_id)
      .maybeSingle()

    if (pageError) {
      throw new Error(pageError.message)
    }

    return pageRow ? { page: toPage(pageRow), wallet: toPageWallet(walletRow) } : null
  }

  const { data: primaryRow, error: primaryError } = await supabase
    .from('quid_pages')
    .select('*')
    .eq('wallet_id', circleWalletId)
    .limit(1)
    .maybeSingle()

  if (primaryError) {
    throw new Error(primaryError.message)
  }

  return primaryRow ? { page: toPage(primaryRow), wallet: null } : null
}

export async function paymentExistsForTxHash(ownerId, txHash) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_payments')
    .select('id')
    .eq('owner_id', ownerId)
    .ilike('tx_hash', txHash)
    .limit(1)

  if (error) {
    throw new Error(error.message)
  }

  return Boolean(data?.length)
}

// A checkout payment that Quid is still tracking may not have its transaction hash yet.
// Treat a same-amount pending checkout as that payment, not as a separate deposit.
export async function hasPendingCheckoutForAmount(ownerId, amount, sinceIso) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_payments')
    .select('id')
    .eq('owner_id', ownerId)
    .eq('kind', 'incoming')
    .eq('status', 'submitted')
    .eq('amount', Number(amount))
    .gte('created_at', sinceIso)
    .limit(1)

  if (error) {
    throw new Error(error.message)
  }

  return Boolean(data?.length)
}

export async function getWalletForPageChain(pageId, chainId) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_page_wallets')
    .select('*')
    .eq('page_id', pageId)
    .eq('chain_id', Number(chainId))
    .maybeSingle()

  if (error) {
    if (error.message.includes('quid_page_wallets')) {
      return null
    }

    throw new Error(error.message)
  }

  return toPageWallet(data)
}

export async function getGatewayWalletForPage(pageId) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_gateway_wallets')
    .select('*')
    .eq('page_id', pageId)
    .maybeSingle()

  if (error) {
    if (error.message.includes('quid_gateway_wallets')) {
      return null
    }

    throw new Error(error.message)
  }

  return toGatewayWallet(data)
}

export async function upsertGatewayWalletRecord(data) {
  const supabase = createSupabaseAdminClient()
  const { data: row, error } = await supabase
    .from('quid_gateway_wallets')
    .upsert(toGatewayWalletRow(data), { onConflict: 'page_id' })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return toGatewayWallet(row)
}
export async function listPaymentsForOwner(ownerId, limit = 10) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_payments')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    if (error.message.includes('quid_payments')) {
      return []
    }

    throw new Error(error.message)
  }

  return data.map(toPayment)
}

function needsNativeGasReceipt(payment) {
  const operation = String(payment.operation ?? '').toLowerCase()
  const tracksNativeGas = operation === 'gateway-deposit' || operation === 'direct-withdrawal'
  const evidence = Array.isArray(payment.feeEvidence) ? payment.feeEvidence : []

  return tracksNativeGas && evidence.some((item) => (
    item?.kind === 'native-gas' &&
    String(item.txHash ?? '').startsWith('0x') &&
    !item.actualGasPaid
  ))
}

export async function listSubmittedPaymentsForOwner(ownerId, limit = 30) {
  const supabase = createSupabaseAdminClient()
  const [submittedResult, receiptResult] = await Promise.all([
    supabase
      .from('quid_payments')
      .select('*')
      .eq('owner_id', ownerId)
      .eq('status', 'submitted')
      .order('created_at', { ascending: true })
      .limit(limit),
    supabase
      .from('quid_payments')
      .select('*')
      .eq('owner_id', ownerId)
      .in('status', ['confirmed', 'failed'])
      .order('created_at', { ascending: false })
      .limit(limit)
  ])

  const error = submittedResult.error ?? receiptResult.error

  if (error) {
    if (error.message.includes('quid_payments')) {
      return []
    }

    throw new Error(error.message)
  }

  const submitted = (submittedResult.data ?? []).map(toPayment)
  const awaitingReceipts = (receiptResult.data ?? []).map(toPayment).filter(needsNativeGasReceipt)

  return [...submitted, ...awaitingReceipts].slice(0, limit)
}

export async function listSubmittedPayments(limit = 100) {
  const supabase = createSupabaseAdminClient()
  const [submittedResult, receiptResult] = await Promise.all([
    supabase
      .from('quid_payments')
      .select('*')
      .eq('status', 'submitted')
      .order('created_at', { ascending: true })
      .limit(limit),
    supabase
      .from('quid_payments')
      .select('*')
      .in('status', ['confirmed', 'failed'])
      .order('created_at', { ascending: false })
      .limit(limit)
  ])

  const error = submittedResult.error ?? receiptResult.error

  if (error) {
    if (error.message.includes('quid_payments')) {
      return []
    }

    throw new Error(error.message)
  }

  const submitted = (submittedResult.data ?? []).map(toPayment)
  const awaitingReceipts = (receiptResult.data ?? []).map(toPayment).filter(needsNativeGasReceipt)

  return [...submitted, ...awaitingReceipts].slice(0, limit)
}

export async function getPaymentById(paymentId) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_payments')
    .select('*')
    .eq('id', paymentId)
    .maybeSingle()

  if (error) {
    if (error.message.includes('quid_payments')) {
      return null
    }

    throw new Error(error.message)
  }

  return toPayment(data)
}

export async function getLatestCheckoutForOwner(ownerId) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_payments')
    .select('*')
    .eq('owner_id', ownerId)
    .eq('kind', 'incoming')
    .eq('status', 'confirmed')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    if (error.message.includes('quid_payments')) {
      return null
    }

    throw new Error(error.message)
  }

  return toPayment(data)
}

function isMeaningfulActivitySource(source, txHash) {
  const normalizedSource = String(source ?? '').toLowerCase()
  const normalizedHash = String(txHash ?? '').toLowerCase()

  return (
    !normalizedSource.includes('balance sync') &&
    !normalizedSource.includes('unindexed') &&
    !normalizedSource.includes('source not identified') &&
    !normalizedHash.startsWith('balance-sync-')
  )
}

export async function getRecentActivityForOwner(ownerId) {
  const supabase = createSupabaseAdminClient()
  const [paymentResult, walletActivityResult] = await Promise.all([
    supabase
      .from('quid_payments')
      .select('created_at, confirmed_at')
      .eq('owner_id', ownerId)
      .eq('status', 'confirmed')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('quid_wallet_activity')
      .select('happened_at, source, tx_hash')
      .eq('owner_id', ownerId)
      .order('happened_at', { ascending: false })
      .limit(20)
  ])

  if (paymentResult.error && !paymentResult.error.message.includes('quid_payments')) {
    throw new Error(paymentResult.error.message)
  }

  if (walletActivityResult.error && !walletActivityResult.error.message.includes('quid_wallet_activity')) {
    throw new Error(walletActivityResult.error.message)
  }

  const latestPaymentAt = (paymentResult.data ?? [])
    .map((payment) => payment.confirmed_at ?? payment.created_at)
    .filter(Boolean)
    .sort((left, right) => Date.parse(right) - Date.parse(left))[0] ?? null
  const latestWalletActivityAt = (walletActivityResult.data ?? [])
    .find((activity) => isMeaningfulActivitySource(activity.source, activity.tx_hash))
    ?.happened_at ?? null
  const timestamps = [latestPaymentAt, latestWalletActivityAt].filter(Boolean)

  if (!timestamps.length) {
    return null
  }

  return {
    occurredAt: timestamps.sort((left, right) => Date.parse(right) - Date.parse(left))[0]
  }
}

export async function getPaymentSummaryForOwner(ownerId) {
  const [payments, recentActivity] = await Promise.all([
    listPaymentsForOwner(ownerId, 100),
    getRecentActivityForOwner(ownerId)
  ])
  const incoming = payments.filter((payment) => payment.kind === 'incoming' && payment.status === 'confirmed')
  const totalReceived = incoming.reduce((total, payment) => total + Number(payment.amount), 0)
  const latestCheckout = [...incoming].sort((left, right) => {
    const leftTime = Date.parse(left.confirmedAt ?? left.createdAt ?? 0)
    const rightTime = Date.parse(right.confirmedAt ?? right.createdAt ?? 0)
    return rightTime - leftTime
  })[0] ?? null

  return {
    totalReceived,
    paymentCount: incoming.length,
    latestPaymentAt: latestCheckout?.confirmedAt ?? latestCheckout?.createdAt ?? null,
    recentActivityAt: recentActivity?.occurredAt ?? latestCheckout?.confirmedAt ?? latestCheckout?.createdAt ?? null
  }
}

export async function listWalletActivityForOwner(ownerId, limit = 8) {
  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_wallet_activity')
    .select('*')
    .eq('owner_id', ownerId)
    .order('happened_at', { ascending: false })
    .limit(limit)

  if (error) {
    if (error.message.includes('quid_wallet_activity')) {
      return []
    }

    throw new Error(error.message)
  }

  return (data ?? []).map(toWalletActivity)
}

export async function upsertWalletActivityRecords(records) {
  if (!records.length) {
    return []
  }

  const supabase = createSupabaseAdminClient()
  const { data, error } = await supabase
    .from('quid_wallet_activity')
    .upsert(records.map(toWalletActivityRow), {
      onConflict: 'tx_hash',
      ignoreDuplicates: true
    })
    .select('*')

  if (error) {
    if (error.message.includes('quid_wallet_activity')) {
      return []
    }

    throw new Error(error.message)
  }

  return (data ?? []).map(toWalletActivity)
}

// Fills in a missing block number on an existing wallet transaction. It never overwrites one.
export async function setWalletActivityBlockNumber(ownerId, txHash, blockNumber) {
  const supabase = createSupabaseAdminClient()
  const { error } = await supabase
    .from('quid_wallet_activity')
    .update({ block_number: blockNumber })
    .eq('owner_id', ownerId)
    .eq('tx_hash', txHash)
    .is('block_number', null)

  if (error) {
    throw new Error(error.message)
  }
}

export async function createPaymentRecord(data) {
  const page = await getPage(data.pageUsername)

  if (!page) {
    throw new Error('Quid page not found.')
  }

  const amount = Number(data.amount)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
    throw new Error('Enter a valid USDC amount.')
  }

  const supabase = createSupabaseAdminClient()

  const identifiers = [
    ['tx_hash', data.txHash],
    ['circle_transaction_id', data.circleTransactionId]
  ].filter(([, value]) => Boolean(value))

  for (const [column, value] of identifiers) {
    const { data: existing, error: lookupError } = await supabase
      .from('quid_payments')
      .select('*')
      .eq('owner_id', page.ownerId)
      .eq(column, value)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (lookupError) {
      throw new Error(lookupError.message)
    }

    if (existing) {
      return toPayment(existing)
    }
  }

  const { data: row, error } = await supabase
    .from('quid_payments')
    .insert(toPaymentRow({
      pageId: page.id,
      ownerId: page.ownerId,
      pageUsername: page.username,
      payerAddress: data.payerAddress,
      recipientAddress: data.recipientAddress ?? page.walletAddress,
      amount: amount.toFixed(6),
      asset: data.asset,
      sourceChain: data.sourceChain,
      destinationChain: data.destinationChain,
      txHash: data.txHash,
      explorerUrl: data.explorerUrl,
      status: data.status,
      kind: data.kind,
      operation: data.operation,
      circleTransactionId: data.circleTransactionId,
      gatewayTransferId: data.gatewayTransferId,
      circleState: data.circleState,
      blockNumber: data.blockNumber,
      failureReason: data.failureReason,
      feeEvidence: data.feeEvidence,
      confirmedAt: data.confirmedAt,
      note: data.note
    }))
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return toPayment(row)
}

export async function updatePaymentExplorerForOwner(ownerId, paymentId, data) {
  return updatePaymentLifecycle(paymentId, data, ownerId)
}

export async function updatePaymentLifecycle(paymentId, data, ownerId = null) {
  const updates = {}

  const fieldMap = {
    txHash: 'tx_hash',
    explorerUrl: 'explorer_url',
    status: 'status',
    circleTransactionId: 'circle_transaction_id',
    gatewayTransferId: 'gateway_transfer_id',
    circleState: 'circle_state',
    blockNumber: 'block_number',
    failureReason: 'failure_reason',
    feeEvidence: 'fee_evidence',
    confirmedAt: 'confirmed_at'
  }

  for (const [key, column] of Object.entries(fieldMap)) {
    if (data[key] !== undefined) {
      updates[column] = data[key]
    }
  }

  if (!Object.keys(updates).length) {
    return getPaymentById(paymentId)
  }

  updates.updated_at = new Date().toISOString()

  const supabase = createSupabaseAdminClient()
  let query = supabase
    .from('quid_payments')
    .update(updates)
    .eq('id', paymentId)

  if (ownerId) {
    query = query.eq('owner_id', ownerId)
  }

  const { data: row, error } = await query.select('*').single()

  if (error) {
    throw new Error(error.message)
  }

  return toPayment(row)
}

