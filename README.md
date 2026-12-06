# PayeeLock

Finance authorizes a contractor installment once. The agent reconciles a pasted invoice and can release only the exact approved payment. The demo targets ParticleCS's Bloxchain Protocol track at ETHGlobal Agentic Markets.

## Run the demo

Use Node.js 22.16 or newer, npm and Foundry Anvil.

```sh
npm ci
anvil --host 127.0.0.1 --hardfork osaka
```

In another terminal:

```sh
npm run demo:proof -- --local
npm run demo:setup -- --local
```

The proof pays its installment. The setup command mints a fresh Account and seeds a new installment for the page. Copy `.env.example` to `.env.local` and set `PAYEELOCK_LOCAL_FIXTURE=1` to use the synthetic extractor on Anvil.

For live invoice extraction, set `GEMINI_API_KEY` in `.env.local`, keep `PAYEELOCK_MODEL=gemini-3.1-flash-lite` and set `PAYEELOCK_LOCAL_FIXTURE=0`. Gemini 3.1 Flash-Lite has a free tier subject to Google's limits. [Create a Gemini API key](https://aistudio.google.com/apikey) · [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite)

Run `npm run dev` and open http://localhost:3000. Process Changed wallet, then run `npm run demo:wrong-wallet` in another terminal. After the rejection appears, process Corrected invoice and Duplicate invoice. The last two steps reference the same payment.

## Architecture

BasicFactory clones a Bloxchain BasicAccount. GuardController checks permissions for both the shared handler and the individual execution selector. Finance signs authorization and cancellation. The agent signs settlement. A separate broadcaster submits the signed operations. Owner and recovery credentials stay outside the app.

Payout holds Demo USD and enforces the current installment version, due time, token, amount and recipient. It atomically marks the installment paid and transfers funds. The server records signed transactions in SQLite before broadcast. Pending polls can rebroadcast identical bytes after an RPC timeout. The payout event and chain status establish payment. Invoice text and excerpts stay off-chain.

## Base Sepolia

Set the RPC, CLI keys and addresses listed in `.env.example`. The demo commands load `.env` and then `.env.local` from the project root. Values already exported in the terminal take precedence. Fund the owner and broadcaster with Base Sepolia test ETH. Run `npm run demo:proof` to collect the proof and `npm run demo:setup` to configure a fresh Account. Both commands save the deployment at `.payeelock/deployment.json`. Supply only the RPC, agent and broadcaster credentials and model configuration to the web server.

The [project spec](PROJECT_SPEC.md) records the local deployment and sponsor versions. Run `npm run typecheck` and `npm run build` to verify the app. All vendor data and invoices are synthetic. Finance approves the debt and verifies a legitimate wallet change through an independent channel before cancelling and replacing the authorization. Base Sepolia receipts, public repository, recording and form submission are pending.

## Deploy the demo on Vercel

1. Use the **Next.js** framework preset, **Node.js 22.x** and the existing `npm run build` command. Seed an installment once from your local terminal with `npm run demo:setup` if you need a fresh one. The selected deployment should have chain ID `84532`.
2. Create an Upstash Redis database and connect it to the Vercel project, or copy its REST URL and write-capable REST token into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. The hosted app uses Redis for its pending payment journal and presenter receipts. [Upstash Vercel integration](https://upstash.com/docs/redis/howto/vercelintegration)
3. In Vercel's Production environment variables, set `PAYEELOCK_DEPLOYMENT_JSON` to the contents of `.payeelock/deployment.json` from the Base Sepolia setup. In PowerShell, `Get-Content -Raw .payeelock/deployment.json` displays that public JSON. Also set `PAYEELOCK_RPC_URL`, `PAYEELOCK_AGENT_KEY`, `PAYEELOCK_BROADCASTER_KEY`, `GEMINI_API_KEY`, `PAYEELOCK_MODEL` and `PAYEELOCK_LOCAL_FIXTURE=0`. Keep the owner and finance keys in the local setup environment. Redeploy after adding the variables. [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables)
4. To show **Confirmed rejection** on the hosted page, put the same Upstash URL and token in your local `.env.local` and run `npm run demo:wrong-wallet` against the same Base Sepolia deployment. The command records the confirmed rejection in Redis so the hosted page can display it.

An already-paid installment can stay online as a record of the demo. PayeeLock uses the saved transaction hash to open its original receipt. For a payment made outside the app before a hash was saved, you can set `PAYEELOCK_SETTLEMENT_HASH` to its Base Sepolia transaction hash. The app verifies that the receipt contains the settlement event for the configured payout contract and installment.

## Record the walkthrough

| Time | Show |
| --- | --- |
| 0:00–0:20 | Ravi's 250 Demo USD invoice asks for a new wallet. Point to the two verified vendors and the authorized recipient. |
| 0:20–1:10 | Process Changed wallet. Run the presenter command and open the receipt. Explain the payout failure and show the unchanged installment. |
| 1:10–1:55 | Process Corrected invoice. Open the receipt for the 250 Demo USD transfer to Ravi. |
| 1:55–2:20 | Process Duplicate invoice. Show the original receipt and the separately captured Bloxchain rejection of the agent's finance operation. |
| 2:20–2:30 | “Even when our agent picks the wrong wallet, the company’s payment rules still hold.” |

Use the public testnet receipts for the submitted recording. Attach the repository, video and evidence to the ETHGlobal entry and provide the repository and feedback file in the builder form. [ETHGlobal prizes](https://ethglobal.com/events/agenticmarkets/prizes) · [Builder feedback](https://forms.gle/DKkTisEkeEeh7nay7)
