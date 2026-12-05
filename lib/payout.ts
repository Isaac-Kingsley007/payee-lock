import { encodeAbiParameters, keccak256, parseAbi, parseUnits, toBytes, type Address } from 'viem';

export const payoutAbi = parseAbi([
  'function authorize(bytes32 id, bytes32 vendor, address recipient, address token, uint256 amount, uint64 due)',
  'function cancel(bytes32 id, uint64 version)',
  'function settle(bytes32 id, uint64 version, address recipient, address token, uint256 amount)',
  'function authorizations(bytes32 id) view returns (uint64 version, bytes32 vendor, address recipient, address token, uint256 amount, uint64 due, uint8 status)',
  'event Settled(bytes32 indexed obligation, uint64 indexed version, address recipient, address token, uint256 amount)',
]);
export const demoAmount = parseUnits('250', 6);
export const raviId = keccak256(toBytes('ravi'));
export function obligationId(account: Address, po: string, installment: bigint) {
  return keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'string' }, { type: 'uint256' }], [account, po, installment]));
}
