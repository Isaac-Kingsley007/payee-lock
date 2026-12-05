# Phase 1 | Establish the governed path | Hours 0–2

**Input.** Start from the [project spec](../PROJECT_SPEC.md). The planning checkout contains the two briefs and a gitignore. Inspect the working tree again and preserve any implementation added since.

1. Use the repository's package manager, or npm if there is no lockfile. Set up the minimum TypeScript script runner and Solidity compile/test tooling. Install viem and both public sponsor packages, pin exact versions and commit the lockfile with the implementation. Defer page work.
2. Check the RPC chain ID, the installed manifest's official Base Sepolia entry and deployed bytecode at the factory and template. Check faucet gas early. Use the official mint example and manifest gas settings. Recover the new Account address from the confirmed clone event.
3. Inspect the installed ABI and provisioning example. Map finance authorization/cancellation and agent settlement to actual roles, permitted targets, selectors, signing steps and submission steps. Identify any required broadcaster, approval or delay. Choose a documented route that can complete in the demo window and settle an active installment without a fresh finance signature.
4. Check whether the Account can enforce different selectors for finance and the agent on the payout target. A payout contract that only checks the common Account caller relies entirely on that distinction upstream. If it cannot be enforced on this path, use a supported role-aware Account extension. Keep all token custody at the enforcing component.
5. Put nonsecret configuration in one place and provide environment variable names in an example file. Finance signs from its own wallet. Keep restricted agent credentials server-side. Add the verified setup details and exact callable signatures to the project build record.

**Exit check.** Run a repeatable setup/readback command. Print chain ID, Account address, configured roles, target/operation mapping and where to read inner execution results. Carry the actual permission proof into phase 2. If RPC credentials or funds are unavailable, exercise real sponsor contracts locally, label the run local and record the exact missing public step.
