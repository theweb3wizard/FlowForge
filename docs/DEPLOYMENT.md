# Deploy the public beta (static only)

The supported release is intentionally dependency-free. Do not deploy the previous Next.js backend or install its dependencies on a public host. A December 2026 audit of its locked runtime dependencies returned 71 advisories including 6 critical, and the predecessor's authentication and transaction recovery were not safe for public use. The static build includes none of those libraries, endpoints, database connections or signing code.

## Local / preview

    node cli/build-release.mjs
    node cli/serve-release.mjs --dist

On the loopback server open http://127.0.0.1:9002/. Without FLOWFORGE_SITE_ORIGIN, preview builds have no canonical domain and contain noindex meta and disallow robots. No account, provider key or database required.

## Cloudflare Pages (recommended free static hosting)

After approving the release and verifying the actual HTTPS domain:

- Framework: None
- Root: repository root
- Build command: node cli/build-release.mjs
- Build output directory: dist
- Build environment variable: SKIP_DEPENDENCY_INSTALL=1
- Node version: 22 or newer
- FLOWFORGE_SITE_ORIGIN: the verified HTTPS origin, no path, trailing query, credentials or port (set for public production only, omit from previews).

Alternatively generate dist locally with the verified origin set and use a static direct-upload project. The public build does not require any Cloudflare Functions, secrets or database.

The included _headers file sets nosniff, no-referrer, frame protection, permissions policy and the content security policy. See official [Pages build images](https://developers.cloudflare.com/pages/configuration/build-image/) and [custom headers](https://developers.cloudflare.com/pages/configuration/headers/).

## Vercel static option

The candidate branch's vercel.json explicitly selects Other (framework null), skips dependency installation, builds only dist, and sets static security headers. This configuration follows [Vercel's static configuration documentation](https://vercel.com/docs/project-configuration/vercel-json). Its actual deployment and dashboard settings are unverified. Ensure no environment-specific overrides re-enable Next. Set FLOWFORGE_SITE_ORIGIN only on the verified public deployment.

Do not change DNS, deployment alias, production project configuration or expose staging material until the owner reviews the release and expected domain. Confirm whether the predecessor is still public; if it is, a reviewed static replacement or pause should be prioritized, not a blind deployment of legacy software.

## Acceptance before public launch

- Open the precise public HTTPS site on mobile and desktop. Verify no mixed content, horizontal scroll, missing content or console exceptions.
- Check source, DevTools network and response headers: no legacy code/runtime functions, no automatic calls, no analytics or cookies, no credentials.
- Run the clearly tagged sample: 3 matches, 1 mismatch. Validate malformed JSON and export evidence. Test an authorized non-sensitive RPC and ensure EIP-1898 support; never sign a transaction.
- Ensure the site reports the verified canonical origin, and robots.txt, sitemap.xml and llms.txt resolve. Submit indexing only through the owner's authorized Search Console if desired.
- Test links back to the Web3 Wizard and GitHub. Don't claim search rankings or external trust that hasn't been earned.

No public host has been verified as part of local candidate testing.
