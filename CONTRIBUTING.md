# Contributing to FlowForge

Start with the read-only public beta, not the disabled legacy app.

1. Fork and create a branch. Use Node.js 22+; no npm install for the release workbench.
2. Review README.md and docs/RELEASE-ASSURANCE.md. Changes to method allowlists, schema, verdicts or evidence format should include a threat-model explanation and fixture tests.
3. Run npm test. Run the browser smoke where Chromium is available.
4. Test malformed data, wrong chain, provider errors, block drift, cancellation, missing fields, oversized inputs, and unauthorized writes. Any unclear observation must be inconclusive, never a match.
5. Do not add analytics, signing-key handling, transaction broadcast, automatic deployment or model dependencies to the public beta without a separately reviewed proposal.
6. Report what you didn't verify. Include screenshots for visual work and mention compatibility implications for manifest/evidence schema changes.

Use small PRs with clear rationale, test commands, actual outcomes and before/after evidence. Original contributions are licensed MIT; preserve third-party notices and licenses.

Security vulnerabilities: see SECURITY.md rather than posting exploit details to a public issue.
