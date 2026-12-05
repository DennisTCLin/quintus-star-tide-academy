# Player coin gifts

Open **好友 → 贈送星幣**, or select a friend and choose the same action. Choose a recipient and positive integer amount, review the recipient/amount, then confirm. Gifts debit the sender and immediately credit the recipient, including offline recipients. Both players see their latest 50 sent/received receipts. No currency is created; gifts do not earn learning rewards or affect the verified leaderboard score.

Recipients must be another registered player in the same household or an existing confirmed friend. The server enforces session ownership, CSRF, friendship, world approval/blocking rules, available balance and safe-integer limits. Public-world names are saved as public aliases in receipts and remain private after links are removed. Receipt IDs do not disclose internal player IDs.

`coin_gifts` is an additive schema migration. Each transfer uses one transaction for ordered account-row locks, both balances/revisions and the durable receipt. A per-sender command ID makes retries idempotent; changed payloads for a used ID are rejected. A same-household gift updates its family row once. Existing game commands continue using the same row locks and revision checks. An uncertain browser request is retained in session storage and retried with its original ID, including after reload.

Validation:
- Production build including content, pronunciation, TypeScript and frontend/backend bundles.
- 1,774 non-database tests passed; environment-gated tests were skipped in that run.
- 11 focused PostgreSQL gift integration cases: auth/CSRF/ownership, invalid amounts/strangers/self, idempotency, races, household transfer, blocked contacts, public-name preservation, database failure rollback, overflow and service restart. Existing friend-trade integration suite also passed.
- Phone (375px) and tablet (820px) browser flows verify confirmation before mutation and a deliberately lost POST response followed by reload/retry with exactly one debit. Only disposable local accounts were used.

Rollback disables the new feature by reverting its code. Keep `coin_gifts` receipts and existing balances; rollback must not automatically reverse completed player transfers or delete the ledger.
