# Legacy application quarantine and re-enable gate

The predecessor's server auth helper returned a universal mock identity. Several client components imported database mutation modules directly, and execution mutation actions did not check the caller. Its recipe runner persisted successful transaction results only after receipt confirmation. A timeout, wallet disconnect or browser reload could leave a submitted transaction unrecorded; blindly retrying the same step can duplicate on-chain effects. This beta does not expose that runner or older wallet write controls. API routes respond 410, legacy public routes redirect, and auth returns no session. Existing code and history remain in the repository for contributors. No customer data was migrated or touched.

Before re-enabling any signing workflow, independent review and staging tests must verify the following. Do not roll it out merely by editing redirects or returning a fake session.

- Managed authentication with real token/cookie verification, CSRF, revocation and ownership scoped to data access; validate action inputs.
- Recipe revisions and chain/account context cannot change after planning. Require explicit operator approval before the first send.
- Durable intent_created state persisted before opening the wallet prompt, recording chain, account, step ID, request hash and nonce where available. If persistence fails, never start a wallet request.
- Persist returned transaction hash immediately before waiting for receipt, in a durable, owner-scoped idempotent record. Never proceed when persistence fails.
- On timeout, disconnect, process/browser restart, RPC errors or uncertain broadcast, treat state as pending/unknown; do not re-send, even if no hash was returned.
- Reconcile with chain, nonce and receipts using a trusted RPC; detect replacement/cancellation/revert; require exact chain/account and matching transaction intent. Verify explicit transaction success, deployment address and resulting state. Don't infer success from a receipt object alone.
- Aborting UI wait does not cancel an already signed transaction. No auto start on navigation; no automatic retry. A retry should require independently resolved state, an explicit reviewed operator action and appropriate idempotency. Legacy failed records without transaction hashes are ambiguous, not automatically safe.
- Verify concurrent execution lock, database constraint/migrations, multi-tenant negative tests, approval tamper/replay resistance, session expiration, unavailable persistence and reconciliation after process crashes. Test only non-funded local/testnet before live rollout.
- Audit AI provider budgets, quota reservation under concurrency, source-size caps, classification limitations, privacy terms, real deployment configs and incident handling.

The legacy dependency audit recorded 71 findings, including 6 critical, in the locked runtime dependency tree. No claim of security clearance applies to the Next shell. The supported deployment copies only static assets, without any dependency installation.

The public Release Assurance beta avoids these risks by never providing signing or broadcasting capabilities. It checks explicit state expectations only and has a separate dependency-free codepath.

An isolated, injectable recovery design lives in src/lib/execution/recovery.mjs and has synthetic tests in tests/recovery.test.mjs. It reserves an intent before asking the wallet, attempts durable hash recording before polling, treats ambiguity as unknown and refuses auto-resend. It is not connected to a signer, real database journal, auth or release UI. No claim of live recovery readiness is made.
