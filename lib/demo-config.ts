import { readFileSync } from 'node:fs';
import { mnemonicToAccount, privateKeyToAccount } from 'viem/accounts';
import { getAddress, type Hex } from 'viem';
import { clients } from './account';
import { governance } from './governance';
import { obligationId } from './payout';

export function demoConfig() {
  const hosted = process.env.PAYEELOCK_DEPLOYMENT_JSON?.trim();
  if (process.env.VERCEL === '1' && !hosted) throw new Error('Missing Vercel deployment configuration');
  const saved = JSON.parse(hosted || readFileSync('.payeelock/deployment.json', 'utf8'));
  if (saved.chainId !== 31337 && saved.chainId !== 84532) throw new Error('Unsupported demo chain');
  if (process.env.VERCEL === '1' && saved.chainId !== 84532) throw new Error('Vercel requires a Base Sepolia deployment');
  const local = saved.chainId === 31337;
  const rpc = local ? 'http://127.0.0.1:8545' : process.env.PAYEELOCK_RPC_URL;
  if (!rpc) throw new Error('Missing testnet RPC');
  const chain = clients(rpc, local);
  const config = {
    chainId: saved.chainId as number, local, po: String(saved.po),
    deploymentBlock: BigInt(saved.deploymentBlock), account: getAddress(saved.account),
    payout: getAddress(saved.payout), token: getAddress(saved.token), ravi: getAddress(saved.ravi), maya: getAddress(saved.maya),
  };
  const signer = (name: string, index: number) => {
    if (local) return mnemonicToAccount('test test test test test test test test test test test junk', { addressIndex: index });
    const key = process.env[name];
    if (!key) throw new Error('Missing demo signing credentials');
    return privateKeyToAccount(key as Hex);
  };
  return {
    ...config, ...chain, id: obligationId(config.account, config.po, 1n),
    signers: () => {
      const relay = signer('PAYEELOCK_BROADCASTER_KEY', 1);
      return { relay, agent: signer('PAYEELOCK_AGENT_KEY', 3), engine: governance(chain, config.account, relay) };
    },
  };
}
