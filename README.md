# FlowForge — EVM Release Assurance

**Know what actually reached the chain.**

An open-source, read-only release-verification workbench for EVM engineers, protocol operators, and agencies. Define what contract state must be true after a deployment or upgrade, evaluate it against one canonical block using your RPC, and export portable evidence.

**[Open the live public beta](https://flowforge.theweb3wizard.xyz/)** · [EVM deployment and upgrade checklist](https://flowforge.theweb3wizard.xyz/evm-release-checklist.html) · [Source code](https://github.com/theweb3wizard/FlowForge)

Built by [Khalid Murtala (The Web3 Wizard)](https://theweb3wizard.xyz/) · [GitHub](https://github.com/theweb3wizard) · [Spellbook](https://spellbook.theweb3wizard.xyz/)

**Scope: public beta (1.0.0-beta.1), not a formal audit or security guarantee.** The workbench and CLI need no account, wallet, database, model API key, or paid subscription. A live run does need an RPC endpoint of your choice, which may charge according to its own terms.

## Why another tool?

Foundry, Hardhat, thirdweb, and Tenderly help teams build, simulate, deploy, and debug. FlowForge focuses on the small but important handover question that comes after the transaction: *did the released contracts actually satisfy our agreed ownership, permission, runtime-code and proxy expectations?*

A versioned JSON manifest carries those expectations from review to post-deploy evidence. The same engine runs in a browser or CI. A failing or unobservable check cannot silently pass, and the product does not ask for a signer. This complements, rather than replaces, audited deployment tooling.

## Start in under a minute

Try the [live workbench](https://flowforge.theweb3wizard.xyz/) without an account or wallet. For local use, Node.js 22 LTS or newer is recommended. No dependency installation is required for the supported workbench or CLI. Clone the default branch:

    git clone https://github.com/theweb3wizard/FlowForge.git
    cd FlowForge
    node cli/serve-release.mjs

Open **http://127.0.0.1:9002/**. If the port is occupied, set PORT to a free port (for example 9003). The server binds to loopback only. Choose **Rehearsal** and **Run sample checks**. The built-in vault sample is synthetic and intentionally contains an ownership mismatch. It should show three matches and one mismatch, not a success banner. Download the evidence JSON and notice the explicit demo tag.

Use the actual browser or a secure HTTPS static host (serve the contents of public/release/). A file:// URL is not supported. No data is uploaded to FlowForge by the app; live RPC requests go directly to your supplied RPC.

## Your first real release

1. Review the deployment with your team. Define explicit, independently checked expectations.
2. Choose builder or JSON editor. Enter the release name, exact chain ID, optional minimum deployment block, and each address/expected value. For a historical recheck supply the exact block number.
3. Validate and export the manifest. Keep it beside the deployment issue, PR or multisig change proposal.
4. Use your **existing** deployment or signing tool to execute approved transactions. FlowForge does not broadcast anything.
5. Enter an RPC URL supporting EIP-1898 block-hash reads with requireCanonical. Browser calls require provider CORS; use the CLI if the browser cannot reach it.
6. Confirm the read-only request and run. Review every match, mismatch, and unknown. Never proceed solely because the UI is green.
7. Download the JSON and retain it with reviewed release artifacts, receipt hashes and the operator's separate sign-off. Re-run after the team's confirmation window.
8. Compare saved live evidence across runs to see observed drift. Imported reports are not authenticated attestations.

### A live read-only testnet example

To try a real observation without deploying, signing, or sending anything, open the [live workbench](https://flowforge.theweb3wizard.xyz/), choose the JSON editor, and enter this manifest:

```json
{
  "schemaVersion": 1,
  "release": "Base Sepolia public predeploy example",
  "chainId": 84532,
  "phase": "post-deploy",
  "checks": [
    {
      "id": "messenger-code",
      "label": "L2 CrossDomainMessenger runtime exists",
      "kind": "code-present",
      "address": "0x4200000000000000000000000000000000000007"
    }
  ]
}
```

Use the public Base Sepolia RPC `https://sepolia.base.org`, validate the manifest, and confirm the read-only run. This specific code-presence observation passed against the public endpoint on December 29, 2026; later results will be at a different canonical block. See the [official Base network reference](https://docs.base.org/get-started/connect-to-base).

The public endpoint is rate limited and may change availability. Browser access requires CORS, and the provider must support [EIP-1898](https://eips.ethereum.org/EIPS/eip-1898) canonical block-hash reads. A failed or unsupported read is **inconclusive**, not evidence that the contract is missing. This small example demonstrates runtime-code presence only; it does not prove that the contract is secure, that the deployment is finalized, or that other checks or RPC providers will work.

### Supported manifest checks

| Kind | What it asserts | Expected |
| --- | --- | --- |
| code-present | Contract address has nonempty runtime code | Implicit true |
| runtime-sha256 | Exact binary runtime bytecode SHA-256 | 64 hex digits, no 0x |
| owner | Canonically encoded owner() address | EVM address; zero is permitted only when explicitly expected |
| role | Canonically encoded hasRole(bytes32,address) | Boolean and explicit role/account |
| implementation | EIP-1967 implementation slot equals expected address, with code at that target | EVM address |
| storage-word | Exact 32-byte storage at a specified slot | 0x plus 64 hex digits |

The implementation check does not cover beacon proxies, diamonds or arbitrary proxy patterns. A role check covers only that specified role/account, not all holders. SHA-256 of runtime **bytes** gives an exact content fingerprint; it is not the on-chain Keccak hash or verified source provenance. Runtime immutables and linked library values must match the intended deployment.

The [manifest schema](public/release/manifest.schema.json) and [example manifest](examples/vault-release.manifest.json) show the supported fields. See the [field guide](docs/RELEASE-ASSURANCE.md) for operational examples, comparison and limitations.

## CI integration

Validate a manifest without network access:

    node cli/flowforge-release.mjs validate examples/vault-release.manifest.json

Run the deterministic synthetic demo (expected exit 1):

    node cli/flowforge-release.mjs demo --output rehearsal.evidence.json

Run a real check with a secret manager or CI supplying FLOWFORGE_RPC_URL; never commit RPC credentials:

    node cli/flowforge-release.mjs check release.manifest.json --output release.evidence.json

Compare two previous live reports:

    node cli/flowforge-release.mjs compare before.evidence.json after.evidence.json

| Exit | Meaning |
| --- | --- |
| 0 | All defined checks match / valid manifest / no observed drift |
| 1 | Mismatch or drift |
| 2 | Inconclusive evidence, cancelled run, invalid input, transport error or other error |

The output file is created only if it does not exist, preventing accidental overwrites. Demo reports never count as live proof. The RPC URL never appears in the report. Evidence files still contain contract addresses, requested checks and release metadata — share them appropriately.

## Testing and deployment

    npm test

After installing the locked packages, run the isolated synthetic local-chain fixture with bash tests/run-local-chain.sh. See [validation evidence](docs/RELEASE-VALIDATION.md).

Browser smoke (install Playwright and its Chromium browser separately if needed):

    PORT=19002 node cli/serve-release.mjs
    # in another terminal: node tests/browser-smoke.cjs

**Deploy only the dependency-free static beta**:

    npm run build

Publish the generated dist/ directory. When the actual HTTPS public domain is verified, set FLOWFORGE_SITE_ORIGIN to that exact origin before building. The build generates an absolute canonical URL, Open Graph URL, robots.txt and sitemap.xml; unconfigured preview builds are noindex by design. Do not use a fabricated domain. The build copies only a fixed allowlist of static workbench files and includes secure headers for Cloudflare Pages and Netlify. Vercel configuration selects a static output with dependency installation skipped.

The previously shipped Next.js/Neon/wallet project remains in source for contributors. It is **not a production deployment target**: an audit of the locked predecessor runtime dependencies found 71 findings (6 critical), in addition to the unsafe legacy authentication and recovery behaviors. For the separate isolated local test harness only, see the legacy scripts and [validation evidence](docs/RELEASE-VALIDATION.md). Never install or serve those dependencies merely to launch the beta.

See [deployment guide](docs/DEPLOYMENT.md) for exact static hosting settings and release gates.

### Important limitations

- All observations rely on your RPC. A dishonest or faulty provider can return incorrect state; compare providers and use your own trusted node for high-risk releases.
- A canonical block now is not permanently finalized. Re-run according to the chain's confirmation and finality requirements.
- EIP-1898 reads are mandatory; unsupported/malformed RPC responses are inconclusive. No silent latest-block fallback.
- A passing report means only the enumerated expectations match at that observed snapshot. It does not prove safety, transaction intent, source correctness, full access-control coverage, or economic correctness.
- The legacy playground is not part of the supported beta. It previously used a universal mock identity and unsafe ambiguous transaction retry behavior. Authentication, persisted transaction intent, receipts/replacement handling, tenant isolation, and spending controls require a separate review. See [legacy recovery gate](docs/LEGACY-RECOVERY.md).

## Contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: [SECURITY.md](SECURITY.md).

The beta is MIT licensed. Dependencies, fonts, icons and other third-party material retain their own respective licenses; the new workbench uses system fonts, original SVG artwork and no third-party frontend dependencies.

### Related projects

- [Spellbook Skills](https://github.com/theweb3wizard/spellbook-skills): evidence-first EVM and AI-agent engineering workflows, complementary to FlowForge's checks.
- [The Web3 Wizard](https://theweb3wizard.xyz/): independent AI-native Web3 product engineering studio.

For collaboration and services, see the studio's public site. No customer adoption, certifications, guaranteed outcomes or formal security audits are claimed here.
