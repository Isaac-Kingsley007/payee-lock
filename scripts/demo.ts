import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeFunctionData, erc20Abi, getAddress, toFunctionSelector, type Address, type Hex } from 'viem';
import { mnemonicToAccount, privateKeyToAccount } from 'viem/accounts';
import { getOfficialAddress, GUARD_CONTROLLER_FUNCTION_SELECTORS, TxAction } from '@bloxchain/sdk';
import { clients, mintAccount, publicNetwork, officialMint } from '../lib/account';
import { governance, operations, operationOutcome, requireCompleted, roles, roleId } from '../lib/governance';
import { demoAmount, obligationId, payoutAbi, raviId } from '../lib/payout';
import { compilePayout, deploy, deploySponsor } from './artifacts';

const local = process.argv.includes('--local');
const required = (name: string) => {
  const value = process.env[`PAYEELOCK_${name}`];
  if (!value) throw new Error(`Set PAYEELOCK_${name}`);
  return value;
};
const signer = (name: string, index: number) => local
  ? mnemonicToAccount('test test test test test test test test test test test junk', { addressIndex: index })
  : privateKeyToAccount(required(`${name}_KEY`) as Hex);
const owner = signer('OWNER', 0);
const relay = signer('BROADCASTER', 1);
const finance = signer('FINANCE', 2);
const agent = signer('AGENT', 3);
const recovery = local ? signer('RECOVERY', 4).address : getAddress(required('RECOVERY_ADDRESS'));
assert.equal(new Set([owner.address, relay.address, finance.address, agent.address, recovery]).size, 5);
const ravi = local ? signer('RAVI', 5).address : getAddress(required('RAVI_ADDRESS'));
const maya = local ? signer('MAYA', 6).address : getAddress(required('MAYA_ADDRESS'));
assert.notEqual(ravi, maya);
const connection = clients(local ? 'http://127.0.0.1:8545' : required('RPC_URL'), local);
const { reader, wallet, chain } = connection;
assert.equal(await reader.getChainId(), chain.id);
const sponsor = local ? await deploySponsor(connection, owner) : {
  BasicFactory: officialMint.factory,
  BasicAccount: officialMint.implementation,
  GuardControllerDefinitions: getOfficialAddress(publicNetwork, 'GuardControllerDefinitions'),
  RuntimeRBACDefinitions: getOfficialAddress(publicNetwork, 'RuntimeRBACDefinitions'),
};
const account = await mintAccount(connection, owner, relay.address, recovery, sponsor.BasicFactory, sponsor.BasicAccount);
const bytecode = compilePayout();
const token = await deploy(connection, owner, bytecode.token, [demoAmount * 4n]);
const payout = await deploy(connection, owner, bytecode.payout, [account.address, token]);
const engine = governance(connection, account.address, relay);
await engine.provision(owner, finance.address, agent.address, payout, {
  guard: sponsor.GuardControllerDefinitions, rbac: sponsor.RuntimeRBACDefinitions,
});
const targets = Object.fromEntries(await Promise.all(Object.entries(operations).map(async ([name, signature]) =>
  [name, await engine.guard.getFunctionWhitelistTargets(toFunctionSelector(signature), owner.address)] as const)));
for (const target of Object.values(targets)) assert.deepEqual(target.map(value => value.toLowerCase()), [payout.toLowerCase()]);
const permissions = Object.fromEntries(await Promise.all(Object.entries(roles).map(async ([name, role]) =>
  [name, await engine.rbac.getActiveRolePermissions(roleId(role), owner.address)] as const)));
const handler = GUARD_CONTROLLER_FUNCTION_SELECTORS.REQUEST_AND_APPROVE_EXECUTION_SELECTOR;
const restrictedGrants = permissions.agent.map(grant => [
  grant.functionSelector, Number(grant.grantedActionsBitmap),
]).sort();
assert.deepEqual(restrictedGrants, [handler, toFunctionSelector(operations.settle)].sort()
  .map(selector => [selector, 1 << TxAction.SIGN_META_REQUEST_AND_APPROVE]));
assert.deepEqual(await engine.rbac.getWalletRoles(agent.address, owner.address), [roleId(roles.agent)]);
console.log('Governed account', { chain: chain.id, account, payout, token, targets, permissions });

const fund = await wallet(owner).writeContract({
  address: token, abi: erc20Abi, functionName: 'transfer', args: [payout, demoAmount],
});
assert.equal((await reader.waitForTransactionReceipt({ hash: fund })).status, 'success');
const po = process.env.PAYEELOCK_PO ?? 'PO-12';
const id = obligationId(account.address, po, 1n);
const wait = (hash: Hex) => reader.waitForTransactionReceipt({ hash });
const balance = (address: Address) => reader.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [address] });
const state = (key = id) => reader.readContract({ address: payout, abi: payoutAbi, functionName: 'authorizations', args: [key] });
const authorization = (key: Hex, amount = demoAmount, due = 0n) => encodeFunctionData({
  abi: payoutAbi, functionName: 'authorize', args: [key, raviId, ravi, token, amount, due],
});
const settlement = (key: Hex, recipient = ravi, asset = token, amount = demoAmount, version = 1n) => encodeFunctionData({
  abi: payoutAbi, functionName: 'settle', args: [key, version, recipient, asset, amount],
});
async function perform(who: typeof owner, name: keyof typeof operations, calldata: Hex) {
  return wait(await engine.submit(await engine.prepare(who, payout, name, calldata)));
}
const authorize = async (key: Hex, amount = demoAmount, due = 0n) =>
  requireCompleted(await perform(finance, 'authorize', authorization(key, amount, due)), account.address);
await authorize(id);
const config = { chainId: chain.id, account: account.address, payout, token, ravi, maya, po, deploymentBlock: (await wait(account.hash)).blockNumber.toString() };
mkdirSync('.payeelock', { recursive: true });
writeFileSync('.payeelock/deployment.json', JSON.stringify(config, null, 2));
if (process.argv.includes('--setup-only')) process.exit(0);

const startingBalances = await Promise.all([balance(payout), balance(ravi), balance(maya)]);
async function rejectSettlement(calldata: Hex, key = id, expectedStatus = 1) {
  const outcome = operationOutcome(await perform(agent, 'settle', calldata), account.address);
  assert.equal(outcome.status, 'failed');
  assert.equal((await state(key))[6], expectedStatus);
  assert.deepEqual(await Promise.all([balance(payout), balance(ravi), balance(maya)]), startingBalances);
  return outcome;
}
const wrongWallet = await rejectSettlement(settlement(id, maya));
const denied = operationOutcome(await perform(agent, 'authorize', authorization(obligationId(account.address, 'DENIED', 1n))), account.address);
assert.equal(denied.status, 'reverted');
if (local) {
  await rejectSettlement(settlement(id, ravi, token, demoAmount + 1n));
  await rejectSettlement(settlement(id, ravi, maya));
  const early = obligationId(account.address, 'EARLY', 1n);
  await authorize(early, demoAmount, (await reader.getBlock()).timestamp + 3600n);
  await rejectSettlement(settlement(early), early);
  const unfunded = obligationId(account.address, 'UNFUNDED', 1n);
  await authorize(unfunded, demoAmount * 2n);
  await rejectSettlement(settlement(unfunded, ravi, token, demoAmount * 2n), unfunded);
  const replacement = obligationId(account.address, 'REPLACEMENT', 1n);
  await authorize(replacement);
  requireCompleted(await perform(finance, 'cancel', encodeFunctionData({ abi: payoutAbi, functionName: 'cancel', args: [replacement, 1n] })), account.address);
  await rejectSettlement(settlement(replacement), replacement, 3);
  await authorize(replacement);
  await rejectSettlement(settlement(replacement), replacement);
  assert.equal((await state(replacement))[0], 2n);
  for (const signer of [finance, agent]) {
    const hash = await wallet(signer).sendTransaction({ to: payout, data: settlement(id), gas: 150_000n });
    assert.equal((await wait(hash)).status, 'reverted');
  }
}
const paid = requireCompleted(await perform(agent, 'settle', settlement(id)), account.address);
const duplicate = operationOutcome(await perform(agent, 'settle', settlement(id)), account.address);
assert.equal(duplicate.status, 'failed');
assert.equal((await state(id))[6], 2);
assert.deepEqual(await Promise.all([balance(payout), balance(ravi), balance(maya)]),
  [startingBalances[0] - demoAmount, startingBalances[1] + demoAmount, startingBalances[2]]);
console.log('Proof passed', { ...config, wrongWallet, denied, paid, duplicate, raviGain: '250 Demo USD' });
