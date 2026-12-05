# Phase 2 | Prove the payment on-chain | Hours 2–9

**Input.** Use phase 1's Account, ABI and signing path. Finish this vertical slice before starting the invoice UI.

1. Deploy Demo USD and the chosen custody component. Seed Ravi at A and Maya at B in the demo vendor fixtures. Fund custody with a bounded balance. Finance authorizes PO-12, installment 1 for Ravi, due now, for 250 Demo USD in integer token base units.
2. Store the stable obligation ID, authorization version, vendor ID, verified recipient, token, exact amount, earliest payment time and status. Scope the ID to the company Account. Refuse a second active version. Finance can cancel Open and, after confirmation and independent verification of a change, issue the next version for that obligation. Reject stale versions and any revision or payment after Paid.
3. Accept a settlement intent containing obligation ID, version, proposed recipient, token and base-unit amount. Through the restricted governed operation, require a current, open, due authorization with identical transfer fields. Mark Paid and use a checked ERC-20 transfer in the same transaction. Revert the state update on transfer failure. Emit a settlement event keyed by obligation and version so another process can recover the original receipt.
4. Provide repeatable setup, seed and proof commands. Run the wrong recipient B first through the real agent role, then try a finance-only operation with that key. Capture mined outcomes for both, including the governed operation result when failure occurs inside a successful outer transaction. A presenter-only testnet command can send the fixed invalid fixture with an explicit gas limit when estimation detects the failure. Keep this control scoped to this chain, deployment, seeded obligation and vendor pair.
5. Submit the corrected A intent against the same authorization. Record the caller/role, transaction hashes, operation results, status and before/after balances for custody, Ravi and Maya. Report preflight refusal separately from mined rejection.

**Exit checks through the configured governed entry points**

| Exercise | Required observation |
| --- | --- |
| B on Ravi's installment, increased amount, wrong token, early payment, insufficient balance | Each fails, leaves the installment Open and moves zero tokens |
| Agent tries finance or admin operations | Governance denies them. Verify permissions also exclude arbitrary calls, transfers, allowances, role changes and replacement of payout logic. Direct calls to external custody from either signer fail |
| Cancel, then replace | Cancelled and superseded versions cannot pay. Only the current version can settle |
| Correct A intent, then repeat or race two submissions | Exactly one settlement event and one 250-token transfer. Ravi gains 250, Maya gains zero, obligation is Paid |

Use isolated fixtures for destructive test cases. Save public explorer links for both rejection types and the successful payment in the project build record. If public deployment is blocked, pass the same checks locally and carry the missing receipts into phase 5.
