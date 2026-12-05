# Phase 4 | Build the one-page demo | Hours 14–18

**Input.** Connect one Next.js page to phase 3's invoice processing and status lookup. Load vendor fixtures and the active authorization from the selected deployment.

1. Show Ravi and Maya with their full wallets. Put **Approved by finance** beside **Requested on invoice**. Include PO, installment, vendor, recipient, token, amount and due time. Make the wallet difference visible without relying on color.
2. Provide editable changed-wallet, corrected and duplicate samples. Use the same obligation and real fixture addresses. The duplicate changes only the invoice number. A single Process invoice action uses the server's decision.
3. Render Review with the reason, Pending with progress, Confirmed rejection with chain evidence, Paid with the transfer, and Already paid with the original receipt. Show the network, Account, calling role and relevant balance changes. Poll a pending attempt through confirmation. Label simulations or locally blocked requests explicitly.
4. Keep finance, deployment and forced wrong-decision controls outside the public page. Let the presenter run phase 2's scoped CLI command while the page refreshes the result from the operation record or receipt. Display the observed failed attempt even though the obligation remains Open.

**Exit check.** On a fresh seeded obligation, process the B invoice, run the presenter command, process the A invoice and process the duplicate. A judge should see in order the reason for review, a mined rejection with Maya's balance unchanged, a 250 Demo USD gain for Ravi and a link back to that one payment. Refresh the page and verify the confirmed outcome and receipt remain accessible.
