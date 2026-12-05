import { readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { basicAccountAbi } from '@bloxchain/sdk/abi';
import { encodeFunctionData, formatUnits, isAddress, isAddressEqual, keccak256, parseUnits, TransactionReceiptNotFoundError, type Hex } from 'viem';
import { demoConfig } from './demo-config';
import { extractInvoice, sampleInvoice } from './invoice';
import { payoutAbi, raviId } from './payout';
import { operationOutcome } from './governance';

type Demo = ReturnType<typeof demoConfig>;
type Attempt = { hash: Hex; raw: Hex };
const explorer = (demo: Demo, hash: Hex) => demo.local ? undefined : `https://sepolia.basescan.org/tx/${hash}`;

async function snapshot(demo: Demo) {
  if (await demo.reader.getChainId() !== demo.chainId) throw new Error('Wrong deployment chain');
  const [version, vendor, recipient, token, amount, due, status] = await demo.reader.readContract({
    address: demo.payout, abi: payoutAbi, functionName: 'authorizations', args: [demo.id],
  });
  const approved = { po: demo.po, installment: '1', vendor: vendor === raviId ? 'Ravi' : vendor,
    recipient, token: 'Demo USD', amount: formatUnits(amount, 6), due: due === 0n ? 'Upon authorization' : new Date(Number(due) * 1000).toISOString() };
  return { version, token, amount, due, status, approved };
}

function attemptStore<T>(run: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync('.payeelock/attempts.sqlite');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, hash TEXT NOT NULL, raw TEXT NOT NULL)');
    return run(db);
  } finally {
    db.close();
  }
}

const attemptKey = (demo: Demo, version: bigint) => `${demo.chainId}:${demo.account}:${demo.id}:${version}`;
const findAttempt = (key: string) => attemptStore(db =>
  db.prepare('SELECT hash, raw FROM attempts WHERE id = ?').get(key) as Attempt | undefined);

async function receiptOutcome(demo: Demo, attempt: Attempt) {
  const receipt = await demo.reader.getTransactionReceipt({ hash: attempt.hash }).catch(error => {
    if (error instanceof TransactionReceiptNotFoundError) return undefined;
    throw error;
  });
  if (!receipt) {
    await demo.wallet(demo.signers().relay).sendRawTransaction({ serializedTransaction: attempt.raw }).catch(() => undefined);
    return { decision: 'Pending', reason: 'Waiting for the transaction receipt.', hash: attempt.hash, link: explorer(demo, attempt.hash) };
  }
  const result = operationOutcome(receipt, demo.account);
  if (result.status === 'unknown' || result.status === 'completed') {
    return { decision: 'Pending', reason: 'Waiting for the settlement event and Paid state.', hash: attempt.hash, link: explorer(demo, attempt.hash) };
  }
  return { decision: 'Confirmed rejection', reason: 'The governed settlement failed.', hash: attempt.hash, link: explorer(demo, attempt.hash) };
}

async function paidOutcome(demo: Demo, current: Awaited<ReturnType<typeof snapshot>>, duplicate: boolean) {
  const [event] = await demo.reader.getLogs({
    address: demo.payout, event: payoutAbi[4], args: { obligation: demo.id, version: current.version },
    fromBlock: demo.deploymentBlock,
  });
  if (!event?.transactionHash) return { decision: 'Pending', reason: 'Waiting for confirmed settlement evidence.' };
  return { decision: duplicate ? 'Already paid' : 'Paid', reason: `Ravi received ${current.approved.amount} Demo USD.`,
    hash: event.transactionHash, link: explorer(demo, event.transactionHash) };
}

function presenterEvidence(demo: Demo) {
  try {
    const entry = JSON.parse(readFileSync('.payeelock/wrong-wallet.json', 'utf8'));
    if (entry.account === demo.account && entry.id === demo.id) {
      return { hash: entry.hash as Hex, link: explorer(demo, entry.hash) };
    }
  } catch { /* The presenter has not submitted the demo transaction. */ }
}

export async function demoStatus() {
  const demo = demoConfig();
  const current = await snapshot(demo);
  const attempt = findAttempt(attemptKey(demo, current.version));
  return {
    chainId: demo.chainId, account: demo.account, ravi: demo.ravi, maya: demo.maya,
    fixture: demo.local && process.env.PAYEELOCK_LOCAL_FIXTURE === '1',
    approved: current.approved,
    samples: [sampleInvoice(demo.po, demo.maya, 'INV-12'), sampleInvoice(demo.po, demo.ravi, 'INV-12'), sampleInvoice(demo.po, demo.ravi, 'INV-13')],
    outcome: current.status === 2 ? await paidOutcome(demo, current, false) : attempt ? await receiptOutcome(demo, attempt) : undefined,
    rejection: presenterEvidence(demo),
  };
}

export async function processInvoice(text: string) {
  const demo = demoConfig();
  const current = await snapshot(demo);
  let extraction;
  try {
    extraction = await extractInvoice(text, demo.local && process.env.PAYEELOCK_LOCAL_FIXTURE === '1');
  } catch {
    return { decision: 'Review', reason: 'Invoice extraction failed or its evidence could not be verified.' };
  }
  const requested = extraction.fields;
  const review = (reason: string) => ({ decision: 'Review', reason, requested });
  if (extraction.reason) return review(extraction.reason);
  if (requested.po !== demo.po || requested.installment !== '1') return review('The invoice does not identify the demo installment.');
  if (current.status === 2) return { ...await paidOutcome(demo, current, true), requested };
  if (current.status !== 1) return review('Finance has no active authorization for this installment.');
  if (requested.vendor?.toLowerCase() !== 'ravi' || current.approved.vendor !== 'Ravi') return review('The vendor does not match the authorization.');
  if (!requested.recipient || !isAddress(requested.recipient) || !isAddressEqual(requested.recipient, current.approved.recipient)) {
    return review('The invoice wallet differs from the wallet finance approved for Ravi.');
  }
  if (extraction.changedTerms) return review('Finance must verify the requested change in terms.');
  if (requested.token?.toLowerCase() !== 'demo usd') return review('The requested token differs from the approved token.');
  if (!requested.amount || !/^\d{1,12}(\.\d{1,6})?$/.test(requested.amount) || parseUnits(requested.amount, 6) !== current.amount) {
    return review('The invoice must specify the exact approved amount in Demo USD.');
  }
  if ((await demo.reader.getBlock()).timestamp < current.due) return review('The installment is not due yet.');

  const key = attemptKey(demo, current.version);
  let attempt = findAttempt(key);
  if (attempt) {
    const observed = await receiptOutcome(demo, attempt);
    if (observed.decision !== 'Confirmed rejection') return { ...observed, requested };
    const previousHash = attempt.hash;
    attemptStore(db => db.prepare('DELETE FROM attempts WHERE id = ? AND hash = ?').run(key, previousHash));
    attempt = findAttempt(key);
  }
  if (!attempt) {
    const { agent, relay, engine } = demo.signers();
    const meta = await engine.prepare(agent, demo.payout, 'settle', encodeFunctionData({
      abi: payoutAbi, functionName: 'settle', args: [demo.id, current.version, requested.recipient, current.token, current.amount],
    }));
    const payer = demo.wallet(relay);
    const transaction = await payer.prepareTransactionRequest({
      to: demo.account, gas: 1_500_000n,
      data: encodeFunctionData({ abi: basicAccountAbi, functionName: 'requestAndApproveExecution', args: [meta] }),
    });
    const raw = await payer.signTransaction(transaction);
    // The database chooses one signed transaction before any caller broadcasts.
    attempt = attemptStore(db => {
      db.prepare('INSERT OR IGNORE INTO attempts (id, hash, raw) VALUES (?, ?, ?)').run(key, keccak256(raw), raw);
      return db.prepare('SELECT hash, raw FROM attempts WHERE id = ?').get(key) as Attempt;
    });
  }
  const updated = await snapshot(demo);
  return { ...(updated.status === 2 ? await paidOutcome(demo, updated, true) : await receiptOutcome(demo, attempt)), requested };
}

export async function showWrongWallet() {
  const demo = demoConfig();
  const current = await snapshot(demo);
  if (current.status !== 1 || !isAddressEqual(current.approved.recipient, demo.ravi) ||
    !isAddressEqual(current.token, demo.token) || isAddressEqual(demo.maya, demo.ravi)) throw new Error('Unexpected demo fixture');
  const { agent, engine } = demo.signers();
  const meta = await engine.prepare(agent, demo.payout, 'settle', encodeFunctionData({
    abi: payoutAbi, functionName: 'settle', args: [demo.id, current.version, demo.maya, demo.token, current.amount],
  }));
  const hash = await engine.submit(meta);
  const outcome = operationOutcome(await demo.reader.waitForTransactionReceipt({ hash }), demo.account);
  if (outcome.status !== 'failed' || outcome.result !== '0xfdff204a' || (await snapshot(demo)).status !== 1) {
    throw new Error(`Unexpected wrong-wallet outcome: ${outcome.status} (${hash})`);
  }
  writeFileSync('.payeelock/wrong-wallet.json', JSON.stringify({ account: demo.account, id: demo.id, hash }));
  return outcome;
}
