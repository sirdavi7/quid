## Implementation Plan: Quid payments platform, Phase 1 of 3 (instant, reliable records)

### Summary
Make every incoming USDC payment to a Quid wallet appear in Quid within seconds, by listening to Circle's wallet notifications instead of scanning the chain. Later phases add shareable receipts with references, and webhooks plus an API for merchants. This plan details Phase 1 and outlines Phases 2 and 3, which will be re-planned and approved before building. Testnet only (Arc Testnet).

### Architecture
- Blockchain: Arc Testnet and the other supported testnets. USDC only.
- Contract: none.
- Notifications: Circle sends a signed POST to the server each time a Quid wallet receives funds (transactions.inbound). Each message carries X-Circle-Signature and X-Circle-Key-Id headers, signed with ECDSA SHA-256. Quid fetches Circle's public key for the key ID (GET /v2/notifications/publicKey/{keyId} with CIRCLE_API_KEY), caches it, and verifies the signature against the raw request body. Circle delivers at least once and may deliver out of order, so Quid acts only on the COMPLETE state and tolerates repeats.
- Frontend: no visual changes. New rows appear through the live refresh already built (the dashboard listens for new payment records).
- Wallet: Circle developer-controlled wallets, as today.

### Files to Create/Modify (Phase 1)
1. app/api/webhooks/circle/route.js (new): HEAD returns 200; POST reads the raw body, verifies the signature, ignores everything except completed inbound USDC transfers, records them, returns 2xx. Bad signature returns 401; temporary failure returns 500 so Circle retries.
2. lib/circle-webhook.js (new): public key fetch with caching and signature verification.
3. lib/store.js: helper to find the page and chain wallet from a Circle wallet ID; Checkout USDC total counts operation "checkout" payments only.
4. lib/circleWallets.js or lib/chains.js: map Circle blockchain names (for example ARC-TESTNET) to Quid chains if not already available.
5. env.local.example: note that the existing CIRCLE_API_KEY is used for key lookup; no new secrets.

Recording rules:
- If the transaction hash already exists in Quid (a checkout payment), add nothing.
- Otherwise save a wallet-activity entry ("Direct deposit", or "Faucet deposit" when the sender is the zero address) and a confirmed incoming payment record (operation "direct-deposit") dated by the transaction, so it appears in Quid money movement and Recent activity and can have a receipt in Phase 2. Duplicates are prevented by the unique transaction hash.
- Decision to confirm on approval: this writes the payment record too (reverted earlier because it inflated the Checkout USDC card). The card now counts checkout payments only. Earlier extra rows are left as they are. If wallet-activity entries only are preferred, say so before building.

### User steps in the Circle Console
1. Deploy so the endpoint is reachable at https://use-quid.vercel.app/api/webhooks/circle.
2. In Circle Console, Webhooks, add that URL as a subscriber for wallet inbound transaction notifications.
3. Send a small test transfer to the Arc wallet and check Webhook Logs for a 200.
4. Optional: restrict the endpoint to Circle's sandbox source IPs.

### Build Sequence
1. Write lib/circle-webhook.js and test the signature check in the sandbox with a locally generated test key.
2. Add the store helpers and chain mapping.
3. Build the webhook route (raw body, deduplication, recording).
4. Verify dashboard and pay pages compile; route returns 200 to HEAD, 401 to an unsigned POST, and 200 to a correctly signed test payload.
5. Report exactly which files changed.

### Phase 2 outline (re-plan before building): receipts and references
- Public receipt page per payment with an unguessable link, copy-link and print/Save as PDF; optional reference field at checkout; CSV export. Needs one small database change run in Supabase.

### Phase 3 outline (re-plan before building): webhooks and API for merchants
- Settings to add a URL and signing secret; signed deliveries with retries and a delivery log; a small read-only API with API keys and a docs page. Needs new database tables.

### Done When
- [ ] A transfer to the Arc wallet appears in Wallet transactions, Quid money movement and Recent activity within seconds with the dashboard closed.
- [ ] Receiving the same notification twice creates no duplicates.
- [ ] A notification with a wrong signature is rejected.
- [ ] Checkout payments are unaffected and the Checkout USDC card counts checkout payments only.
- [ ] Circle Console Webhook Logs show successful deliveries.
- [ ] No header, footer or styling changes.

## Ready to build?
