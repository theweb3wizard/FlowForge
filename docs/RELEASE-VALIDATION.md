# Release candidate validation

The December 2026 beta workbench is tested locally. These are engineering test results, not external customer/pilot adoption claims or a formal security audit.

- Node unit + CLI: 84 passing tests at release candidate. Manifest bounds, invalid input, pinning, wrong/stale chain, historical block, timeout/cancellation handling, Ethereum ABI decoding, code hash, missing code, role/owner mismatch, implementation and storage word, reorg, malformed RPC, method allowlist, no secret in evidence, report comparison/import, CLI exit codes/no clobber, and injected transaction-recovery failure states.
- Local EVM: real contracts compiled with the locked solc and deployed to an ephemeral Hardhat/EDR chain (31337) only. Actual RPC reads checked 7 state assertions (runtime presence and fingerprint, owner, two role memberships, proxy implementation and slot); wrong expected owner returned blocked. No public network activity, no funded wallet, and no user keys.
- Browser: actual Chromium (headless) at 1440×1024 and 390×844, from the standalone server and compiled Next entry. Tested sample (3 match / 1 mismatch), synthetic HTTP live path, no external demo traffic, explicit live consent, JSON syntax errors, invalid target, add/remove checks, downloaded report, no JS exceptions, no horizontal overflow. Screenshots reviewed; no claim of testing physical phones, other browsers or accessibility certification.
- New static build: no dependency install, fixed asset allowlist, canonical URL/sitemap only on configured HTTPS origin, noindex preview, security headers, unsafe origin and unexpected output/symlink checks tested.
- Legacy Next build/typecheck (not a deployment target): passed using locked dependencies; public root redirects to /release/index.html (200); five prior AI endpoints returned HTTP 410; legacy playground, recipes, dashboard and sign-in redirected. Static SEO files returned 200. No environment credentials needed.
- Original and current source retained in Git. Legacy authentication, transaction writes and AI routes are deliberately unavailable. Separate injected recovery primitive has controlled tests but no actual signer or durable database adapter. It logs intent reservation and returned hash before receipt observation; an ambiguous outcome cannot trigger automatic resend.

Dependency audit: the locked predecessor runtime dependencies yielded 71 findings (2 low, 20 moderate, 43 high, 6 critical) in npm audit --omit=dev on Dec 29, 2026, including the Next.js and legacy wallet/auth dependency chains. This is why public deployment must use only the static output; these dependencies are not imported by the beta runtime. A successful Next build is not security clearance. Re-audit, upgrade, and validate separately before ever serving the legacy shell.

Not verified: public production hostname and CSP on that specific host, customer-supplied real RPC providers and CORS behaviors outside local fixtures, multiple wallet providers, actual signer/account auth, formal audit, high-volume load or customer workflows. Do not market the old application as safe or re-enable its code without the separately documented gate.

Run:
 
    npm test
    npm ci
    npm run legacy:typecheck
    npm run legacy:build
    npm run build
    bash tests/run-local-chain.sh

For browser smoke see root README. The local EVM test uses only localhost and synthetic Hardhat accounts; never point it at real RPCs or run against a shared node.
