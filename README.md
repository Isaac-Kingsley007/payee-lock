# PayeeLock

**Let AI pay contractor invoices within limits finance approves on-chain.**

![PayeeLock cover showing an approved invoice payment and a blocked alternate route](submission/payeelock-cover.png)

Built for **ETHGlobal Agentic Markets** and ParticleCS’s **Best Governed Agentic App with Bloxchain Protocol** track.

[Open the demo](https://payee-lock-beta.vercel.app/) · [View the payment on BaseScan](https://sepolia.basescan.org/tx/0xcb5f00b4e21857c645ecb0ab4a04a0565c903abbc44650fe880cc71411d4cc40) · [Read sponsor feedback](FEEDBACK.md)

## The problem

Ravi’s invoice says his wallet changed. The update could be legitimate, or someone could have altered the invoice. If an AI agent pays the address it reads, the payment can go to the wrong person. A company-wide allowlist can still let that happen when the new address belongs to another approved contractor.

## How PayeeLock works

Finance authorizes an installment with a specific vendor, wallet, token, exact amount, and earliest payment time. Gemini extracts those fields from the pasted invoice. The server compares them with the on-chain terms and flags a mismatch for review.

**Bloxchain controls who can act.** Finance can authorize and cancel installments. The agent can sign settlement operations. A separate broadcaster submits the signed calls through a governed BasicAccount configured with role and target restrictions. [Governance integration](lib/governance.ts)

**The payout contract controls what can move.** It holds Demo USD and checks the current authorization version, recipient, token, amount, and due time. It marks the installment Paid in the same transaction as the transfer. A failed transfer leaves it Open. A new invoice number still refers to the same installment. [Payout contract](contracts/Payout.sol)

## Demo walkthrough

The demo follows **PO-12, installment 1** for **250 Demo USD**. Both Ravi and Maya are approved demo vendors. Finance authorized Ravi’s wallet for this installment.

| Step | What happens |
| --- | --- |
| Process **Changed wallet** | The invoice requests Maya’s wallet. The app shows **Review** with the approved and requested wallets side by side. |
| Run the presenter’s wrong-wallet command | The real agent role submits the mismatch. The payout fails, Maya receives zero, and the installment stays Open. [Rejection receipt](https://sepolia.basescan.org/tx/0xc0e68c71973e50ce0daebd97a3fec9f68bb44c516d871808d5a7daad6b6128d9) |
| Process **Corrected invoice** | Ravi receives exactly 250 Demo USD and the installment becomes **Paid**. [Payment receipt](https://sepolia.basescan.org/tx/0xcb5f00b4e21857c645ecb0ab4a04a0565c903abbc44650fe880cc71411d4cc40) |
| Process **Duplicate invoice** | A new invoice number returns **Already paid** and the original settlement. |

The proof script also attempts a finance-only action with the agent key and checks that Bloxchain rejects it. The app distinguishes a failed Bloxchain operation from the status of the outer transaction.

**Base Sepolia (84532)** · [Governed account](https://sepolia.basescan.org/address/0xDb0D5863AE47b7c970fD9ff41F758661298c0F2f) · [Payout custody](https://sepolia.basescan.org/address/0x53f75b7100b0dcfc1bda000c76c9ce672ebb5358) · [Demo USD token](https://sepolia.basescan.org/address/0x8f49824cbf75cdd0f374e8034414e414580de68f)

The hosted demo shows the completed installment. Seed a fresh installment locally to replay the full sequence.

## Run locally

Use Node.js **22.16+**, npm, and Foundry Anvil. Start the local chain in one terminal.

```sh
anvil --host 127.0.0.1 --hardfork osaka
```

In the project folder, install dependencies and seed a fresh installment.

```sh
npm ci
npm run demo:setup -- --local
```

Set `PAYEELOCK_LOCAL_FIXTURE=1` in `.env.local` to use the sample invoice parser on Anvil. For Gemini extraction, set `GEMINI_API_KEY`, use `PAYEELOCK_MODEL=gemini-3.1-flash-lite`, and set `PAYEELOCK_LOCAL_FIXTURE=0`. See [.env.example](.env.example).

Run `npm run dev` and open [localhost:3000](http://localhost:3000). After processing **Changed wallet**, run `npm run demo:wrong-wallet` from a second terminal. Then process **Corrected invoice** and **Duplicate invoice**.

Run `npm run demo:proof -- --local` for the integration checks, including wrong token or amount, premature settlement, insufficient funds, superseded authorizations, and agent permissions. The proof creates and pays its own installment. Run setup again afterward to replay the browser demo.

## Base Sepolia and Vercel

1. Set the Base Sepolia RPC, separate wallet credentials, and demo addresses from [.env.example](.env.example). Fund the owner and broadcaster with test ETH. Run `npm run demo:setup` locally to write `.payeelock/deployment.json`, or `npm run demo:proof` to run the scripted proof on Base Sepolia.
2. Use the **Next.js** preset, **Node.js 22.x**, and `npm run build` on Vercel. Copy the deployment JSON into `PAYEELOCK_DEPLOYMENT_JSON`. Add the RPC URL, restricted agent and broadcaster keys, Gemini settings, and the Upstash REST URL and write token to the server environment. Keep the owner and finance keys in the local setup environment.
3. For the hosted rejection step, use the same Upstash settings when running the presenter command locally. If an older paid installment has no saved transaction hash, set `PAYEELOCK_SETTLEMENT_HASH` to its Base Sepolia transaction hash. The app verifies the matching settlement event before showing the link.

**Stack** · Next.js, TypeScript, Gemini 3.1 Flash-Lite, Zod, viem, Solidity, OpenZeppelin, Bloxchain SDK 2.0.2 and contracts 2.0.0. The server records signed transactions before broadcast in SQLite locally or Upstash Redis on Vercel.

The demo uses synthetic vendors, pasted invoices, and test tokens. Finance verifies genuine wallet changes independently before replacing an authorization.
