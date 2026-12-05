import {
  GuardController, RuntimeRBAC, MetaTransactionSigner, GuardConfigActionType, RoleConfigActionType, TxAction,
  GUARD_CONTROLLER_FUNCTION_SELECTORS as guardSelectors, GUARD_CONTROLLER_OPERATION_TYPES as guardOperations,
  RUNTIME_RBAC_FUNCTION_SELECTORS as roleSelectors, RUNTIME_RBAC_OPERATION_TYPES as roleOperations,
  encodeAddTargetToWhitelist, encodeRegisterFunction, guardConfigBatchExecutionParams,
  encodeCreateRole, encodeAddWallet, encodeAddFunctionToRole, roleConfigBatchExecutionParams,
} from '@bloxchain/sdk';
import { basicAccountAbi } from '@bloxchain/sdk/abi';
import { keccak256, toBytes, toFunctionSelector, parseAbi, parseEventLogs, type Hex, type Address, type LocalAccount, type TransactionReceipt } from 'viem';
import type { Clients } from './account';

const sign = TxAction.SIGN_META_REQUEST_AND_APPROVE;
const execute = TxAction.EXECUTE_META_REQUEST_AND_APPROVE;
export const roles = { finance: 'PAYEELOCK_FINANCE', agent: 'PAYEELOCK_AGENT', relay: 'PAYEELOCK_RELAY' } as const;
export const roleId = (name: string) => keccak256(toBytes(name));
export const operations = {
  authorize: 'authorize(bytes32,bytes32,address,address,uint256,uint64)',
  cancel: 'cancel(bytes32,uint64)',
  settle: 'settle(bytes32,uint64,address,address,uint256)',
} as const;
type Operation = keyof typeof operations;
const operationName = (name: string) => `PAYEELOCK_${name.toUpperCase()}`;

export function governance(connection: Clients, account: Address, relay: LocalAccount) {
  const { reader, chain, wallet } = connection;
  const guard = new GuardController(reader, wallet(relay), account, chain);
  const rbac = new RuntimeRBAC(reader, wallet(relay), account, chain);

  async function signed(signer: LocalAccount, target: Address, handler: Hex, selector: Hex, operation: Hex, params: Hex, gas: bigint) {
    const meta = await guard.createMetaTxParams(account, handler, sign, 900n, 0n, signer.address);
    const unsigned = await guard.generateUnsignedMetaTransactionForNew(signer.address, target, 0n, gas, operation, selector, params, meta);
    return new MetaTransactionSigner(reader, wallet(signer), account, chain).signMetaTransactionWithWallet(unsigned);
  }

  async function prepare(signer: LocalAccount, payout: Address, name: Operation, calldata: Hex) {
    const selector = toFunctionSelector(operations[name]);
    if (calldata.slice(0, 10) !== selector) throw new Error('Payout selector mismatch');
    return signed(signer, payout, guardSelectors.REQUEST_AND_APPROVE_EXECUTION_SELECTOR,
      selector, roleId(operationName(name)), `0x${calldata.slice(10)}`, 250_000n);
  }

  async function submit(meta: Awaited<ReturnType<typeof prepare>>) {
    return wallet(relay).writeContract({
      address: account, abi: basicAccountAbi, functionName: 'requestAndApproveExecution',
      args: [meta], gas: 1_500_000n,
    });
  }

  async function provision(owner: LocalAccount, finance: Address, agent: Address, payout: Address, definitions: { guard: Address; rbac: Address }) {
    const actions = Object.entries(operations).flatMap(([name, signature]) => [
      { actionType: GuardConfigActionType.REGISTER_FUNCTION,
        data: encodeRegisterFunction(reader, definitions.guard, signature, operationName(name), [sign, execute]) },
      { actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST,
        data: encodeAddTargetToWhitelist(reader, definitions.guard, toFunctionSelector(signature), payout) },
    ]);
    const guardParams = await guardConfigBatchExecutionParams(reader, definitions.guard, actions);
    const guardMeta = await signed(owner, account, guardSelectors.GUARD_CONFIG_BATCH_META_SELECTOR,
      guardSelectors.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR, guardOperations.CONTROLLER_CONFIG_BATCH, guardParams, 3_000_000n);
    requireCompleted(await (await guard.guardConfigBatchRequestAndApprove(guardMeta, { from: relay.address })).wait(), account);

    const roleActions = [
      { name: roles.finance, wallet: finance, selectors: [operations.authorize, operations.cancel].map(toFunctionSelector).concat(guardSelectors.REQUEST_AND_APPROVE_EXECUTION_SELECTOR), action: sign },
      { name: roles.agent, wallet: agent, selectors: [toFunctionSelector(operations.settle), guardSelectors.REQUEST_AND_APPROVE_EXECUTION_SELECTOR], action: sign },
      { name: roles.relay, wallet: relay.address, selectors: Object.values(operations).map(toFunctionSelector), action: execute },
    ].flatMap(role => [
      { actionType: RoleConfigActionType.CREATE_ROLE, data: encodeCreateRole(reader, definitions.rbac, role.name, 1n) },
      { actionType: RoleConfigActionType.ADD_WALLET, data: encodeAddWallet(reader, definitions.rbac, roleId(role.name), role.wallet) },
      ...role.selectors.map(selector => ({
        actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
        data: encodeAddFunctionToRole(reader, definitions.rbac, roleId(role.name), {
          functionSelector: selector, grantedActionsBitmap: 1 << role.action,
        }),
      })),
    ]);
    const roleParams = await roleConfigBatchExecutionParams(reader, definitions.rbac, roleActions);
    const roleMeta = await signed(owner, account, roleSelectors.ROLE_CONFIG_BATCH_META_SELECTOR,
      roleSelectors.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR, roleOperations.ROLE_CONFIG_BATCH, roleParams, 3_000_000n);
    requireCompleted(await (await rbac.roleConfigBatchRequestAndApprove(roleMeta, { from: relay.address })).wait(), account);
  }

  return { guard, rbac, prepare, submit, provision };
}

export function operationOutcome(receipt: TransactionReceipt, account: Address) {
  const logs = receipt.logs.filter(log => log.address.toLowerCase() === account.toLowerCase());
  const abi = parseAbi([
    'event TransactionEvent(uint256 indexed txId, bytes4 indexed functionHash, uint8 status, address indexed requester, address target, bytes32 operationType, bytes32 resultHash)',
    'event TxExecutionResult(uint256 indexed txId, bytes result)',
  ]);
  const events = parseEventLogs({ abi, eventName: 'TransactionEvent', logs });
  const terminal = events.reverse().find(event => event.args.status === 5 || event.args.status === 6);
  const result = parseEventLogs({ abi, eventName: 'TxExecutionResult', logs })
    .find(event => event.args.txId === terminal?.args.txId);
  return {
    hash: receipt.transactionHash, outer: receipt.status, id: terminal?.args.txId,
    result: result?.args.result,
    status: receipt.status === 'reverted' ? 'reverted' : terminal?.args.status === 5 ? 'completed' : terminal?.args.status === 6 ? 'failed' : 'unknown',
  };
}

export function requireCompleted(receipt: TransactionReceipt, account: Address) {
  const outcome = operationOutcome(receipt, account);
  if (outcome.status !== 'completed') throw new Error(`Governed operation ${outcome.hash} ${outcome.status}: ${outcome.result ?? ''}`);
  return outcome;
}
