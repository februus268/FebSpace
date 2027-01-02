# Phase 6 operations

## Registration and orders

Email registration stores a temporary password hash, email and name in Redis for 20 minutes. Verification requires the latest link and the password. Only successful verification creates a customer in PostgreSQL. Re-register after expiry. Migration V8 removes incomplete active local customer records with a null verification timestamp and no orders. Old verification links for those registrations expire on rollout. Existing customers without a security row and OAuth accounts keep their access.

The initial order confirmation links to My orders. Customers download the document and PDF receipt directly. The failed delivery queue retries initial delivery. The customer resend endpoint has been removed.

## Documents

* In Documents, save a replacement file and publish it to record a new version. Keep historical private objects in storage. Version history begins with the file available at migration. Buyers can download older published versions from order details.
* In Bundles, choose 2 to 10 published individual documents. Review the draft and price before publishing. Membership is fixed. Each download streams a ZIP of the latest published member files.
* In the editor, open Draft with Gemini. Set the server-only Vercel variable `GEMINI_API_KEY` and redeploy. Optionally set `GEMINI_MODEL`. Generation sends notes and, only when explicitly selected, a PDF up to 3 MB to Google. Check rights before sharing any document. Review the result and apply it to the editor. Publication is manual.

## Reporting and email

* Analytics shows net revenue and a chronological funnel for signed-in customer and product pairs. Checkout tracking begins at deployment. Direct checkout without a tracked view is outside the funnel. Events expire after 365 days.
* Customers can share a referral link. A last-click cookie lasts 30 days. Reports exclude self-referrals, free orders and refunds. No rewards or commissions are issued.
* News and reminders are separate opt-ins under Email & referrals. Confirm a campaign only when ready to send to the current subscribers. Reminder eligibility begins five minutes after order creation, with more than two minutes left to pay. The scheduled worker checks eligibility again before delivery. A sleeping service can miss this window.
* Operations groups new API errors by handler and exception class. The latest hour is in Vietnam time. Check backend logs for the corresponding hour. Older aggregate events lack these details. Payment alerts are a separate queue.
