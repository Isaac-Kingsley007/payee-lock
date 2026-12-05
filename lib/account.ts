import { BasicFactory, assertNetworkIsOfficial, basicFactorySendGasLimit, getOfficialBasicMint, resolveOfficialNetwork } from '@bloxchain/sdk';
import manifest from '@bloxchain/contracts/official-deployed-addresses.json' with { type: 'json' };
import { createPublicClient, createWalletClient, http, isAddressEqual, type Address, type Chain } from 'viem';
import type { LocalAccount } from 'viem/accounts';
import { baseSepolia, foundry } from 'viem/chains';

export const publicNetwork = resolveOfficialNetwork(manifest as Parameters<typeof resolveOfficialNetwork>[0], baseSepolia.id);
assertNetworkIsOfficial(publicNetwork);
export const officialMint = getOfficialBasicMint(publicNetwork);

export function clients(rpc: string, local: boolean) {
  const chain: Chain = local ? foundry : baseSepolia;
  const transport = http(rpc);
  return {
    chain,
    reader: createPublicClient({ chain, transport, pollingInterval: 750 }),
    wallet: (account: LocalAccount) => createWalletClient({ chain, transport, account }),
  };
}

export type Clients = ReturnType<typeof clients>;

export async function mintAccount(
  connection: Clients,
  owner: LocalAccount,
  broadcaster: Address,
  recovery: Address,
  factoryAddress: Address,
  templateAddress: Address,
) {
  const { chain, reader, wallet } = connection;
  if (await reader.getChainId() !== chain.id) throw new Error('Incorrect RPC chain ID');
  if (!await reader.getCode({ address: factoryAddress }) || !await reader.getCode({ address: templateAddress })) {
    throw new Error('Factory or Account template has no deployed bytecode');
  }
  const factory = new BasicFactory(reader, wallet(owner), factoryAddress, chain, basicFactorySendGasLimit(publicNetwork));
  if (!isAddressEqual(await factory.implementation(), templateAddress)) throw new Error('Factory template mismatch');
  const mint = await factory.cloneBlox({
    initialOwner: owner.address, broadcaster, recovery, timeLockPeriodSec: 86_400n,
  }, { from: owner.address });
  const receipt = await mint.wait();
  const address = factory.cloneAddressFromReceipt(receipt);
  if (receipt.status !== 'success' || !address) throw new Error('Account mint did not confirm');
  return { address, hash: receipt.transactionHash };
}
