# PayeeLock build instructions for Codex

Read IDEA.md first. It defines the product and the pitch. Use this guide to turn the idea into a project spec, build a working testnet demo, and verify the evidence. Target exactly one prize track, ParticleCS’s Best Governed Agentic App with Bloxchain Protocol.

## First milestone

Inspect the repository and preserve existing work. Use the existing package manager and conventions. For a new project, use Next.js with TypeScript, viem and Solidity. Write PROJECT_SPEC.md, then proceed with implementation in the same task. Keep the spec short enough to check against running code.

Before investing in UI, prove that the configured Bloxchain Account can perform one permitted settlement and reject one prohibited action. Use the official governed Account example, the latest public versions of @bloxchain/contracts and @bloxchain/sdk, and the official deployment manifest linked in IDEA.md. Pin the actual versions. Record the chain ID, package versions, custody address, deployed roles, allowed operations and how an inner execution failure is surfaced. Verify method names against the installed ABI. If credentials or faucet funds block deployment, continue with local integration tests and clearly identify the outstanding public-testnet evidence.

## Implement the money path

1. **Finance authorizes the obligation.** Use a separate finance wallet to register PO-12, installment 1, Ravi’s vendor ID and wallet A, the Demo USD contract, 250 units in the token’s own decimals, and the earliest settlement time. Store identifiers and amounts on-chain. Keep raw invoices and excerpts off-chain.
2. **Bind payment to the installment.** Use a stable company-scoped obligation ID. Only the active authorization can settle. Check the proposed recipient, token and exact amount, the due time, and the open status at execution. Treat payment and the move to Paid as atomic. A failed transfer leaves the obligation open. Use integer base units throughout.
3. **Make revisions explicit.** Only finance can cancel an open authorization. A verified wallet change creates a replacement tied to the same obligation after cancellation confirms. The contract must reject stale authorization versions and prevent any further payment once the obligation is paid. A different invoice number gives no new authority.
4. **Enforce roles through Bloxchain.** Give the agent only the settlement operation. Restrict changes to terms, roles, target contracts and approvals to the proper administrative path. If using an external payout contract, verify that finance-only operations and settlement remain distinguishable when both originate from the same governed Account. Test that the agent cannot reach an unrestricted transfer path. Seed the governed payout component with Demo USD and fund the agent key only for testnet gas.

## Implement the invoice path

Use a server-side model call to turn pasted invoice text into schema-validated fields with short supporting excerpts. Treat the invoice and model output as untrusted. Resolve the work order and installment against chain state. Compare the claimed recipient against the authorized recipient before constructing a typed settlement request. Preserve the recipient actually requested in the invoice. Silently replacing it would conceal the discrepancy the product exists to catch.

Send ambiguous references, conflicting addresses, missing or malformed amounts, changed terms and unavailable model responses to review. Keep the signer, chain, deployment, permitted method and token configuration under application control. Keep the finance key out of the application and the restricted agent key out of client bundles, logs and version control.

After submission, record the transaction hash and display Pending until confirmed. On retry or timeout, reconcile the known transaction and current installment state first. Use confirmed operation results, contract events and balance changes to distinguish a successful payout from a submitted request. Link a duplicate to the original settlement.

## Build the judge-facing demo

Use a single page with editable sample invoices, approved terms, requested terms and the reason for each decision. Show distinct states for review, pending, confirmed rejection, paid and already paid. Label the token Demo USD. Keep the deliberate wrong-decision demonstration testnet-only and scoped to the seeded installment and vendor fixtures. A CLI command operated by the presenter is sufficient.

Run these steps in order against the same authorization:

| Action | Pass condition |
| --- | --- |
| Paste Ravi’s invoice requesting Maya’s wallet B | Both wallets are registered vendors. The UI shows the recipient mismatch and queues review. |
| Submit that incorrect intent with the real agent role using the demo control | On-chain execution rejects the payout. Maya receives zero Demo USD and the installment remains open. Save the explorer link and operation result. |
| Submit the corrected invoice requesting Ravi’s wallet A | Ravi receives exactly 250 Demo USD. The installment becomes Paid. Save the explorer link and balance delta. |
| Retry with another invoice number | The app identifies the existing settlement. The total amount paid remains 250. |

Capture a separate Bloxchain-enforced rejection when the agent tries a finance-only operation. This demonstrates the sponsor’s role enforcement alongside the application’s installment rule.

## Verification and handoff

- Exercise the real governed entry points in integration tests. Cover incorrect recipient, incorrect amount or token, premature settlement, insufficient funds, cancelled or superseded authorization, agent administration attempts, and competing requests to settle the same installment. Verify post-transaction balances and state.
- Use a new seeded obligation for a fresh demo run so previous successful settlements retain their meaning. Run the repository’s type checks, tests and production build. Document the commands that actually worked.
- In README.md, include setup, environment variable names, architecture, custody, role permissions, network, verified deployment addresses, explorer links and how to reproduce the demo. Identify synthetic inputs and any remaining limitations. Never present a simulation as a mined transaction.
- Prepare a 2–4 minute walkthrough and root-level FEEDBACK.md based on actual experience with both sponsor packages. Track the public repository, feedback form and submission status accurately. Only mark external steps complete when they have occurred.
- Keep the build focused on the payment demonstration. Defer email ingestion, PDF parsing, accounting integrations and additional chains. Finish with a short report identifying what ran locally, what was verified on testnet and anything still required for submission.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
