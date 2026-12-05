# PayeeLock | 24-hour build spec

Give finance one decision: authorize a contractor installment. An agent can then reconcile an invoice and release exactly that payment. The demo succeeds when Maya is a verified vendor and her wallet still cannot receive Ravi's installment.

## Execution order

Codex should read [IDEA.md](IDEA.md) and [AGENT.md](AGENT.md), then implement one phase at a time. Run each phase's exit check and leave the command and result for the next phase. Hours are elapsed build time.

| Hours | Spec | Deliverable |
| --- | --- | --- |
| 0–2 | [1. Governed account](specs/01-governed-account.md) | Pinned dependencies, account and verified execution path |
| 2–9 | [2. Payment proof](specs/02-payment-proof.md) | Scripted wrong-wallet rejection, finance-role rejection and correct payout |
| 9–14 | [3. Invoice to settlement](specs/03-invoice-to-settlement.md) | Server-side extraction, reconciliation and retry-safe settlement |
| 14–18 | [4. Judge-facing page](specs/04-judge-page.md) | One editable invoice flow with chain evidence |
| 18–24 | [5. Verification and submission](specs/05-verification-and-submission.md) | Rehearsed demo, evidence, video and sponsor handoff |

## Shared decisions

- Use Next.js, TypeScript, viem and Solidity. One company, one governed Account, two synthetic vendors, one Demo USD token and one open installment for the walkthrough. Pasted text stands in for the inbox. Defer OCR, email ingestion, scheduling, exports and additional chains.
- Target Base Sepolia, chain ID `84532`. The public npm registry reported `@bloxchain/sdk@2.0.2` and `@bloxchain/contracts@2.0.0` on 2026-12-05. Recheck latest at build time and lock the tested pair. [SDK registry](https://registry.npmjs.org/@bloxchain/sdk/latest) · [Contracts registry](https://registry.npmjs.org/@bloxchain/contracts/latest)
- Start with the sponsor's BasicFactory → BasicAccount example. Catalog `createx-v1.1.0` lists factory `0xd0b7fb73518a6f02a06213c909ecb9f410c48da8` and template `0xcd82b509a099b69e612ebc8c20bbe9f900b17402`. Each build gets its own Account address. [Official example](https://github.com/PracticalParticle/Bloxchain-Protocol#integrate-with-the-sdk) · [Deployment manifest](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json)
- Planned custody is a payout contract holding a bounded Demo USD balance. Use this route only after proving per-role target and operation restrictions. A supported governed Account extension that holds the tokens and enforces equivalent restrictions is the fallback.

| Actor | Permitted operations |
| --- | --- |
| Finance, separate wallet | Authorize, cancel and issue a verified replacement through governance |
| Agent, restricted server signer | Submit settlement against existing terms. Holds testnet gas only |
| Account administrator | Configure governance. Keep administrative and recovery credentials outside the app |
| Contractor | Provide invoice text. Needs no signing key for this flow |

An obligation is identified by company, work order and installment. Each authorization starts Open and ends Paid or Cancelled. Only a confirmed cancellation permits a replacement version. Paid closes the obligation permanently. Invoice numbers are display metadata. Keep raw text and excerpts off-chain.

## Build record

Installed SDK 2.0.2 and contracts 2.0.0. The setup uses the BasicFactory mint example and release artifacts from the npm package. Finance signs authorize/cancel, the agent signs settle, and a separate broadcaster submits those signed operations. Each signer needs the generic GuardController handler permission and its permitted payout selectors. Only the payout contract is whitelisted. Custody is held by the payout contract.

Local proof ran on Anvil 31337. Account `0x763e69d24a03c0c8B256e470D9fE9e0753504D07`, payout `0x09635f643e140090a9a8dcd712ed6285858cebef`, token `0x7a2088a1bfc9d81c55368ae168c2c02570cb814f`. Wrong wallet produced a successful outer receipt with Bloxchain status Failed and payout error selector `0xfdff204a`. Agent authorization reverted at the Account. Payment completed and moved 250 Demo USD to Ravi. These addresses and receipts belong to the local run. Public deployment and explorer evidence require funded Base Sepolia signers.

Read-only verification confirmed chain ID 84532 and deployed bytecode at both official Base Sepolia catalog addresses. The public check did not create a PayeeLock Account.

The production HTTP rehearsal on a separate local Account exercised review, the mined wrong-wallet rejection, pending, paid and already paid. The duplicate referenced the original transaction `0x4223e01adc985648db30208378ff5ade2bb3e90ec6a4cdcfb93648dc9c516d6d`. A fixture supplied synthetic invoice extraction for this run. Live model extraction awaits model credentials.
