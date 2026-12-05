import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import solc from 'solc';
import { type Abi, type Address, type Hex, type LocalAccount } from 'viem';
import type { Clients } from '../lib/account';

type Artifact = {
  abi: Abi;
  bytecode: Hex;
  linkReferences?: Record<string, Record<string, { start: number; length: number }[]>>;
};

export function compilePayout() {
  const result = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity',
    sources: { 'Payout.sol': { content: readFileSync('contracts/Payout.sol', 'utf8') } },
    settings: { evmVersion: 'cancun', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
  }), { import: (path: string) => ({ contents: readFileSync(join('node_modules', path), 'utf8') }) }));
  const errors = result.errors?.filter((item: { severity: string }) => item.severity === 'error');
  if (errors?.length) throw new Error(errors.map((item: { formattedMessage: string }) => item.formattedMessage).join('\n'));
  const contracts = result.contracts['Payout.sol'];
  const artifact = (name: string): Artifact => ({ abi: contracts[name].abi, bytecode: `0x${contracts[name].evm.bytecode.object}` });
  return { payout: artifact('Payout'), token: artifact('DemoUSD') };
}

export async function deploy(connection: Clients, signer: LocalAccount, artifact: Artifact, args: readonly unknown[] = []) {
  const hash = await connection.wallet(signer).deployContract({ ...artifact, args });
  const receipt = await connection.reader.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success' || !receipt.contractAddress) throw new Error(`Deployment failed: ${hash}`);
  return receipt.contractAddress;
}

export async function deploySponsor(connection: Clients, signer: LocalAccount) {
  const addresses: Record<string, Address> = {};
  for (const name of ['EngineBlox', 'SecureOwnableDefinitions', 'RuntimeRBACDefinitions', 'GuardControllerDefinitions', 'BasicAccount', 'BasicFactory']) {
    const artifact: Artifact = JSON.parse(readFileSync(join('node_modules', '@bloxchain', 'contracts', 'artifacts', `${name}.json`), 'utf8'));
    let bytecode = artifact.bytecode;
    for (const contracts of Object.values(artifact.linkReferences ?? {})) {
      for (const [library, locations] of Object.entries(contracts)) {
        const address = addresses[library];
        if (!address) throw new Error(`Missing link for ${library}`);
        for (const { start, length } of locations) {
          const offset = 2 + start * 2;
          bytecode = `${bytecode.slice(0, offset)}${address.slice(2)}${bytecode.slice(offset + length * 2)}` as Hex;
        }
      }
    }
    addresses[name] = await deploy(connection, signer, { ...artifact, bytecode }, name === 'BasicFactory' ? [addresses.BasicAccount] : []);
  }
  return addresses;
}
