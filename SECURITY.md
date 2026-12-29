# Security policy

Supported beta scope: the public read-only Release Assurance engine, workspace and CLI. Legacy AI/transaction/auth paths remain disabled and are not approved for production. The locked legacy dependency audit identified 71 findings (6 critical). Do not deploy the Next shell; publish only the static dist/ output.

Report security issues privately through GitHub's vulnerability reporting if enabled, or contact the maintainer using https://theweb3wizard.xyz/. Include affected revision, minimal synthetic reproduction, expected / observed behavior and suggested severity. Never send private keys, live secrets, customer data or unauthorized real-chain transactions. Do not probe third-party accounts or infrastructure.

Known trust limitations: RPC evidence is provider-supplied, block finality is chain-dependent, JSON reports are editable, and selected expectations are not a smart-contract audit. Review docs/RELEASE-ASSURANCE.md and docs/LEGACY-RECOVERY.md for scope and gates.
