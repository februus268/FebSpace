# Operations and recovery

Open **Admin → Operations**. All times are Vietnam time. The overview groups API failures and rate limits by hour over the last 24 hours. The browser tab shows per-page averages in milliseconds, unitless CLS, and counts of browser errors. Browser reports are best effort. They exclude admin pages, honor Do Not Track and carry no query strings, email, stack traces or user IDs. Repeated errors of the same category and page group are counted once per document. Requests are rate limited. Aggregates are retained for seven days by the cleanup worker.

## Triage

* **Payment alerts** lists PayOS lookup conflicts, conflicting verified notifications and duplicate payment references. Correlate the PayOS code, order and ledger before acknowledging. Acknowledgement records review only. It does not change payment state, credit the ledger, refund a transfer or resume automated checks. Watch the dashboard and application error logs. There is no external paging service.
* **Email history** shows the latest job per order. SENT indicates provider acceptance. For an inbox issue, check Resend delivery events separately. **Failed jobs** allows a new attempt only for an eligible purchase after the previous job failed. Check provider configuration first. A retry does not create a payment. The signed-in owner can download the document and receipt even when email is down.
* **Audit log** shows admin mutations that reached MVC, with UTC+7 time, administrator UUID, route pattern, target UUID where available and HTTP result. Request bodies and credentials are excluded. Access denials before MVC and infrastructure changes are outside this log.

## Isolated validation

The Staging reliability workflow builds the app, starts a new PostgreSQL 16 database and Redis service, loads synthetic records and runs the scripts under qa. These scripts are for ephemeral CI services only. Never point them at a production database. No production secrets are required. Use matching PostgreSQL client and server major versions. Run the workflow manually after infrastructure changes.

1. The restore drill dumps a custom archive and restores it into a separate new database. It compares deterministic content checks for accounts, products, orders, payments, ledger, delivery jobs, payment alerts and Flyway history. It also verifies the joined order and failed job. The disposable target and archive are removed after verification.
2. Playwright covers product detail, browser monitoring, sign-in, the cart shortcut, account order deep links, PDF receipts and admin operations.
3. The bounded test makes 60 read-only requests with four concurrent clients to the loopback storefront. It fails on any error or p95 of five seconds or higher. It does not measure public infrastructure capacity.
4. Lighthouse CI measures Home, Shop and a product. Performance below 75 warns. Accessibility below 85 or SEO below 80 fails. Reports stay local to the runner.

## Production recovery checklist

The CI drill does not establish Neon backup retention or restore production data. Check the available restore window and latest recovery timestamp in the actual Neon project before changes. Use an isolated recovery branch or new database at the selected timestamp, with outbound delivery, payment calls, scheduled jobs and webhooks disabled. Restrict access to the restored data. Check Flyway history, table counts, sample order ownership, ledger balances, queued deliveries and R2 object availability. PostgreSQL backups do not include R2 files. Compare provider transactions since the recovery point before considering a cutover. Record the elapsed recovery time and potential data loss. Keep the old database available for rollback. A production cutover requires a separate decision.
