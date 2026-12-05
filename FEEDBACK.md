# Bloxchain builder feedback

PayeeLock uses SDK 2.0.2 and contracts 2.0.0. The packaged factory, template and linked libraries let us reproduce the real Account on local Anvil without compiling the sponsor repo.

- The GuardController guide shows message signing for a configuration batch. The installed release validates an EIP-712 digest. Our first batch failed with InvalidSignature. Using the SDK's MetaTransactionSigner typed-data helper fixed it. Linking directly to that helper in the batch examples would remove an integration detour. [GuardController guide](https://github.com/PracticalParticle/Bloxchain-Protocol/blob/main/docs/guard-controller.md)
- A custom signing role needed grants on both the shared requestAndApproveExecution handler and the individual execution selector. An end-to-end example with different execution selectors per role would help.
- TransactionEvent and TxExecutionResult distinguish an outer revert from a mined operation that failed inside a successful outer receipt. A short receipt-decoding example would make it easier to surface that distinction in a UI.
