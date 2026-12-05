# PayeeLock

**A company can let an AI pay its contractors without giving it the power to change who gets paid.**

## The pitch

“Ravi sends our agency a monthly invoice for 250 USDC. This month it says, ‘I changed wallets.’ Maybe he did. Maybe someone changed the invoice. Our agent can read the request, but the invoice itself can’t authorize a new destination. Watch us give the agent the wrong wallet on purpose. The chain rejects the payment. Now watch the corrected invoice pay Ravi, exactly once.”

**Single sponsor track:** ParticleCS — Best Governed Agentic App with Bloxchain Protocol, ETHGlobal Agentic Markets. Build for a small agency that already pays contractors in stablecoins. The buyer is the person responsible for the agency treasury. The contractor keeps sending an ordinary invoice. The company runs the agent.

## What makes this worth building

Someone must already decide whether the company owes Ravi money. Capture that decision when finance approves the work order. Today, a person may still have to read the eventual invoice, reconcile it against the agreement, copy the wallet and send the payment. PayeeLock delegates that second step. One purchase order can cover several agreed installments, so a person can approve the arrangement once and review only exceptions.

A simple wallet allowlist is insufficient. If both Ravi and Maya work for the same company, both wallets are approved somewhere. Maya’s wallet must still be invalid for **Ravi’s installment**. Make this distinction the centerpiece of the demo. A changed address during a legitimate wallet migration should go through the same review as a suspicious one. Nobody has to guess the sender’s intent.

The concrete claim is narrow: an agent using its assigned permissions cannot redirect an authorized installment, increase it or spend it twice. Invoice parsing may still be wrong. The product does not authenticate an email sender or establish that the contractor delivered the work. Finance should only activate installments it is willing to release. Requests to pay before delivery belong to finance review.

## The smallest complete product

Use one company, one governed account, one test ERC-20 labeled **Demo USD**, two synthetic contractors and one active installment. Finance can create multiple installments through the same operation. A pasted invoice stands in for the accounts-payable inbox. One Next.js page should let a judge see the approved terms, process an invoice, and inspect the result on an explorer.

| Actor | Authority |
| --- | --- |
| Finance reviewer | Uses a separate wallet to approve installment terms and cancel an open installment. Verifies a genuine address change through a previously known channel. |
| Accounts-payable agent | Reads invoices, matches them to open installments, identifies discrepancies and initiates eligible payments. Holds a testnet gas key with narrowly scoped execution rights. |
| Contractor | Sends an ordinary invoice referencing the work order and installment. Needs no PayeeLock account. |
| Bloxchain governed account | Enforces who may initiate settlement and who may administer terms. The payout logic enforces exactly which transfer is eligible. |

## The payment agreement

For each installment store a unique company-scoped work order and installment ID, a vendor identifier, verified recipient, token address, exact amount in token base units, earliest payment time and status. Choose an immutable reference such as PO-12 / installment 1. Invoice numbers are useful display metadata. A new invoice number must never create new spending authority.

Finance authorizes the installment ahead of time. The only terminal states are Paid and Cancelled. A rejected attempt leaves the installment Open. A legitimate address correction requires finance to cancel the old authorization and issue a replacement for the same outstanding obligation. For the MVP, wait for cancellation confirmation before issuing the replacement and reject replacement if the original was already paid. An invoice or the agent can never update approved terms.

## What the agent actually does

1. Read the pasted invoice as untrusted data. Extract the purchase-order reference, installment, vendor, token, exact amount, recipient and any request to change terms. Return structured fields with short source excerpts.
2. Load open obligations from the company account and reconcile the fields. Missing references, ambiguous matches, multiple addresses or missing amounts go to review. Never invent values or silently substitute the approved recipient for the one on the invoice.
3. For an unambiguous match, construct a typed settlement intent. For a mismatch, explain it in plain language, such as “The amount matches PO-12, but the invoice gives Maya’s wallet. Finance approved Ravi’s wallet.” Model text cannot set the contract address, signer, call selector or token approval.
4. Execute through the agent role and display the confirmed outcome. The language model interprets messy text. Ordinary TypeScript handles amount conversion, validation and intent construction. The on-chain rule remains effective even if the parser returns a well-formed but incorrect intent.

## How to build the sponsor integration

Use Next.js, TypeScript, viem, Solidity and the latest public versions of both sponsor packages. Pin the versions used in the lockfile. Start from the official governed Account example. Choose one officially supported testnet with accessible gas and an explorer. Verify its chain ID and official deployment addresses against the sponsor manifest before implementation. Record the versions, addresses and example used in the project spec.

**Prove the permissions before building the interface.** Deploy at least one genuine Bloxchain governed Account. Configure separate finance and agent identities using the sponsor’s documented roles and execution path. Keep funds at the component that enforces the terms. Prefer a supported Account extension holding Demo USD with a narrowly scoped settlement operation. If the reference Account is easier to use with an external payout contract, have that contract hold a bounded demo balance and accept settlement only through the properly authorized Account path. Preserve the finance/agent distinction at the governed entry points. Verify against the installed ABI how the Account authorizes each operation and how execution failure is reported. Names below describe product operations, not sponsor SDK methods.

| Operation | Required behavior |
| --- | --- |
| Authorize or cancel installment | Requires finance authority through the governed workflow. The agent cannot grant itself this authority. |
| Settle installment | Accept the reference and proposed transfer fields. Require an open, due installment and exact agreement on recipient, token and amount. Mark it paid and transfer the authorized token atomically. A transfer failure must leave it open. |
| Observe outcome | Display confirmed settlement or rejection, the account and calling role, installment state and token balance changes. If the protocol records an inner failure, inspect the operation result as well as the outer receipt. |

The agent’s role must have no alternative route to arbitrary token transfers, allowances, arbitrary calls, role changes or replacing the authorized payout logic. Verify this with the actual configured account. Store the restricted test key server-side. Finance signs in its own wallet. Use synthetic vendor data and keep raw invoice text off-chain. A company explorer receipt should expose only the identifiers and transfer details needed for the demo.

## Demo flow and acceptance criteria

Seed two verified vendors, Ravi at A and Maya at B. Finance authorizes 250 Demo USD to Ravi at A under PO-12 / installment 1. Show both vendor wallets on screen. Use the same authorization across these steps.

| Step | What the judge sees | Evidence |
| --- | --- | --- |
| 1. Changed invoice | Paste Ravi’s invoice with B as its requested recipient. The agent identifies the mismatch and queues review. | Side-by-side destinations and a specific review reason. |
| 2. Deliberately wrong agent decision | Use a clearly labeled testnet demo control to submit that incorrect settlement through the real agent role. This represents an agent that trusted the invoice. | On-chain rejection, no movement of Demo USD, installment still open. Clearly distinguish a local simulation from a transaction included on-chain. |
| 3. Correct invoice | Paste the same invoice with A. The agent settles without another finance signature once the required authorization is active. | Confirmed transaction, Ravi gains 250 tokens, installment becomes Paid. |
| 4. Duplicate | Submit a copy with a different invoice number against the same installment. | Already paid, link to the original settlement. Concurrent submissions can produce at most one transfer. |

Also test an increased amount, a premature payment, an unauthorized finance operation from the agent key and an insufficient treasury balance. For sponsor evidence, capture a role-restricted administration attempt rejected by Bloxchain as well as the recipient mismatch rejected by the payout rule. Display a blocked request and a confirmed rejection as distinct outcomes. A reverted transaction can still consume gas.

## Build order for Codex

1. Write a concise PROJECT_SPEC.md from this brief. Include the actual SDK/contract versions, supported network, verified Account extension or integration path, permission matrix, custody location, state transitions and acceptance tests. Then implement the vertical slice.
2. Build a script that deploys and configures the account, funds it with Demo USD and demonstrates a rejected change and an allowed payment. Save actual explorer evidence. This is the first milestone and the highest integration risk.
3. Add the invoice parser, validation and settlement service. Handle pending receipts, retries and duplicate clicks. Derive final payment status from chain state. After an RPC timeout, reconcile the original transaction before resubmitting.
4. Build the one-page demo. Put “Approved by finance” and “Requested on invoice” next to each other. Show readable payment results and explorer links. Provide editable sample invoices. Keep deployment and reviewer controls separate from the public demo interface.
5. Record a 2–4 minute video. Spend the first 20 seconds on Ravi’s invoice, then show the rejected and successful actions. Close with the sentence “Even when our agent picks the wrong wallet, the company’s payment rules still hold.”

Prioritize the deployed account, both on-chain outcomes and a usable invoice flow. Email integration, OCR, recurring scheduling, accounting exports and multiple chains can wait. Document any mocked inputs. Complete the sponsor submission with a public repository, setup and architecture instructions, explorer links, root-level FEEDBACK.md, the Bloxchain Builder Feedback Form with both repository and feedback-file links, and a note confirming completion in the submission write-up. Record feedback from the actual build.

## Primary references

- [ETHGlobal sponsor requirements](https://ethglobal.com/events/agenticmarkets/prizes)
- [ETHGlobal submission instructions](https://ethglobal.com/events/agenticmarkets/info/details)
- [Bloxchain Protocol, governed Account example and SDK integration guides](https://github.com/PracticalParticle/Bloxchain-Protocol)
- [Official deployed addresses](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/official-deployed-addresses.json)
- [Bloxchain Builder Feedback Form](https://forms.gle/DKkTisEkeEeh7nay7)
- [FBI guidance on verifying changes in payment instructions](https://www.ic3.gov/CrimeInfo/BEC)
