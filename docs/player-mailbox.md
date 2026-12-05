# Player mailbox

The header envelope replaces the main-screen raid report panel and raid notices. Its badge combines unread gifts and defense reports. The mailbox stays closed until the player opens it; new mail never opens a dialog, starts narration, or runs a celebration. The reports tab retains the latest 30 reports and existing read controls; defense rules and the incoming raid countdown are folded under 自動防守說明. Battle scenes and media are unchanged.

The gifts tab shows the sender and amount. Opening a gift explicitly plays a finite gold-coin animation; reduced-motion settings show a static coin. 知道了 acknowledges only that receipt. Closing the mailbox keeps it unread, and 收送紀錄 opens the existing gift history. Transfers already credit the recipient before a letter is opened; reading never awards currency again.

The additive migration adds nullable `coin_gifts.read_at` and an unread index. Existing receipts become unread. The notifications endpoint returns the oldest unread receipt and the full unread count, including more than the history limit of 50. Acknowledgements enforce authenticated recipient ownership and CSRF, persist through restart, and are idempotent. A stale poll cannot override an acknowledgement response; an uncertain acknowledgement can be retried without affecting any other receipt or balance. Existing contact-alias privacy rules also apply to notifications.

Validation:
- Production build, content/pronunciation audit, TypeScript and frontend/backend bundles passed.
- Full available suite: 200 files / 1,774 tests passed; 41 database-gated files / 395 tests skipped in that run.
- Focused real PostgreSQL suite: all 14 gift integration tests passed, including 51 unread gifts, recipient isolation, concurrent acknowledgements, restart persistence and unchanged currency.
- Browser flows: Chromium at 320px; WebKit at 820px and 390px with reduced motion. Verified no automatic dialogs, no raid panels on the home/conquest screens, 30 reports inside the mailbox, folded defense explanation, explicit gift animation, sender/amount, close-without-read, acknowledgement/reload and lost-response retry.
- Browser reports use an injected valid 30-report conquest fixture and mocked read response; gifts use disposable local accounts and real local PostgreSQL endpoints. Production UI verification proxies API requests to those fixtures, causing zero production account writes.

Rollback may revert the UI/API code while retaining the additive column, receipt ledger and balances. Do not reverse completed gifts or erase read records.


## Read all

The mailbox now has a 全部已讀 button above both tabs. One click acknowledges the current gift batch and unread defense report IDs, without opening letters or playing celebrations. The empty button is disabled, requests show a busy state, success is announced inline, and partial failures retain their original batch for retry. Closing/reopening does not expand the retry scope; a fresh click after completion can acknowledge newer mail.

The gift notification response includes an opaque `through` receipt. `POST /api/coin-gifts/read-all` authenticates the recipient and CSRF, validates ownership of that receipt, and marks unread receipts through its `(created_at, receipt_id)` boundary. It does not update balances, delete receipts, or modify other players. Both ordinary child and approved adult game routes support it. No schema migration is needed.

Read-all validation: production build passed; 16 PostgreSQL gift integration tests and 6 defense-report tests passed. Chromium 320px and WebKit 820px browser flows use real local gift endpoints with injected conquest reports, covering both categories, unopened gifts, lost response plus partial report failure, retry with a later gift, gift-only/report-only/empty states, reload persistence, and preserved history/currency. Production UI checks use the same local fixtures and make no production account writes.
