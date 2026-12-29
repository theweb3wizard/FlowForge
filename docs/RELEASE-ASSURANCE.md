# Release assurance field guide

## Use cases

**Ownership handover.** Assert the vault's owner is the reviewed multisig, not the deployer. If the contract uses AccessControl instead of Ownable, use explicit role membership checks for both the new recipient and outgoing deployer. A missing owner function is unknown, not evidence of renunciation.

**Proxy upgrade.** Assert the EIP-1967 implementation pointer, then independently assert the implementation address's runtime fingerprint. FlowForge does not identify ERC-1967 compliance, validate upgrade authorization/storage compatibility, or detect all proxy patterns.

**Deploy across chains.** Keep a per-chain manifest because contract addresses and dependency state differ. Use the chain ID to catch RPC misconfiguration. The optional minimum block prevents stale endpoints from returning pre-deployment state. The optional exact block allows an archived snapshot recheck.

**Configuration drift.** Keep the same manifest and collect reports at two different blocks. The comparison surface highlights differences in observed values. It is not a proof that a change was authorized. Review the relevant transaction history outside FlowForge.

## Schema design and fail-closed semantics

Schema version 1 restricts checks to explicit primitives. Unknown fields, duplicate IDs, malformed addresses, overlong payloads, invalid booleans and unknown check kinds are rejected before any RPC calls. Maximum 24 checks and 64 KiB manifest. Chain IDs are positive safe integers; optional block numbers are canonical decimal strings.

The live runner:

1. Compares eth_chainId with the manifest before collecting state.
2. Reads the requested block or latest block, records its numeric height and 32-byte hash and checks an optional lower bound.
3. Sends each state read via EIP-1898 blockHash with requireCanonical:true.
4. Validates response shape, exact ABI word widths/padding; requires runtime code where relevant. It does not treat revert, timeout, missing state, noncanonical response, invalid boolean or empty result as false.
5. Re-reads the chain ID and block by number; if either cannot be revalidated, every result becomes unknown. This is not an authenticated consensus proof.
6. Produces a normalized manifest SHA-256 fingerprint and a versioned evidence report. A mismatch is blocked, missing evidence is inconclusive, all defined matches is pass.

The client only permits eth_chainId, eth_getBlockByNumber, eth_getCode, eth_call and eth_getStorageAt. RPC response bodies are bounded to 256 KiB, with an 8-second request timeout and explicit cancellation. It doesn't use redirects, browser cookies, arbitrary user-provided calldata or server-side fetching. Never enter a seed phrase or wallet secret. The RPC URL remains in the active input and is not persisted by the application. A provider can observe client IP, contract addresses and requests; its privacy and billing terms apply.

Recommended chain of trust: get independent reviewed expectations; use trusted RPC; verify receipt and chain separately; run FlowForge; obtain human sign-off; keep evidence with deployment logs. For valuable releases corroborate via independent nodes and audit procedures.

## Runtime SHA-256

Use the bytecode expected at runtime, not constructor creation bytecode. The check covers the exact byte sequence, including immutables and compiler metadata. For example, using a trusted build artifact's correctly linked deployedBytecode string in Node.js:

    node --input-type=module -e "import{runtimeHash}from'./public/release/engine.mjs';console.log(await runtimeHash('0x6000'))"

A match is not verified source code or Keccak EXTCODEHASH. It is an equality check over the chosen binary fingerprint.

## What we deliberately do not claim

The tool can identify only expectations entered by the operator. It does not find vulnerabilities, infer intended ownership, attest receipt validity, audit bytecode, inspect every role, enforce an on-chain release gate, handle custody, sign transactions, detect every scam or substitute for audited smart contracts. Evidence JSON is editable and should be independently recomputed, not trusted as signed.

## Privacy and hosting

This beta has no sign-up or analytics, and it does not collect manifest or RPC state through a FlowForge backend. Live queries go directly to the operator's chosen endpoint; an RPC provider may log requests. The browser session remains in memory until reload. Exported JSON stays with the operator. If hosted elsewhere, review that host's own logs/policies. No credentials in manifests or report text, userinfo or URLs stored in files. Restrict production origin and headers to your requirements.

## See also

[EIP-1898 block identifiers](https://eips.ethereum.org/EIPS/eip-1898), [EIP-1967 proxy storage slots](https://eips.ethereum.org/EIPS/eip-1967), [OpenZeppelin access control](https://docs.openzeppelin.com/contracts/5.x/access-control), [Foundry](https://getfoundry.sh/), [Hardhat Ignition](https://hardhat.org/ignition/), [Tenderly](https://tenderly.co/). The product is independently developed; no affiliation implied.
