# FebSpace infrastructure

[Domains](#domains) · [Service inventory](#service-inventory) · [Deployment](#deployment) · [Callbacks](#callbacks) · [Troubleshooting](#troubleshooting)

Use this page to find the dashboard, setting, or endpoint to check when a deployment, payment, or delivery fails. The plan limits below are reference values. Confirm the active plan and region in each provider's dashboard.

## Domains

Manage the `nvcongquyen.tech` zone in [Cloudflare](https://dash.cloudflare.com/). Verify the provider bindings separately after a DNS change.

| Public address | Destination | Where to manage it |
| --- | --- | --- |
| [febspace.nvcongquyen.tech](https://febspace.nvcongquyen.tech) | Next.js storefront | Vercel project → Domains. Use the record Vercel gives this subdomain. |
| `api.nvcongquyen.tech` | Spring Boot API | Render service → Custom Domains. Point the Cloudflare `api` CNAME at the Render hostname. |
| Storefront `/media/{productId}/{variant}` | Published covers and previews | The [media Worker](../../workers/media/README.md) checks publication with Spring on cache misses and reads R2 directly. Next.js and Spring provide the fallback. |

**Media rollout.** Deploy Spring first, then Next.js. Verify an existing cover and preview on the storefront. In Cloudflare R2 → `febspace-public` → Settings, disable all Custom Domains and the Public Development URL. Check that old direct URLs no longer return objects, then retest the storefront. Keep the existing `R2_PUBLIC_BASE_URL` on Render for matching legacy database references even after disabling public access. The editor uses a separate admin-only route for draft covers.

**Original documents stay private.** Keep public access disabled for `febspace-private00`. Customers download through the authenticated API. Never attach the CDN hostname to this bucket.

## Service inventory

| # | Service and dashboard | FebSpace responsibility | Plan limits and operational notes |
| --- | --- | --- | --- |
| 1 | [GitHub Actions](https://github.com/februus268/FebSpace/actions) | Hosts the monorepo and runs separate frontend and backend checks. | [Standard hosted runners](https://docs.github.com/en/billing/concepts/product-billing/github-actions) are free for public repositories. Both workflows filter changes by path. |
| 2 | [Vercel](https://vercel.com/dashboard) | Builds and serves the Next.js storefront from `frontend/`. | [Hobby](https://vercel.com/docs/plans/hobby) includes 100 GB of fast data transfer. [Hobby terms](https://vercel.com/legal/terms) restrict usage to personal or non-commercial projects. Choose a plan that permits sales before taking live payments. |
| 3 | [Render](https://dashboard.render.com/) | Runs the Java 21 Spring Boot container. Target region is Singapore. The [Dockerfile](../../backend/Dockerfile) caps the JVM heap at 340 MB. | [Free web services](https://render.com/docs/free) can sleep after 15 idle minutes and share 750 instance hours per workspace each month. Allow for cold starts when testing webhooks. |
| 4 | [UptimeRobot](https://dashboard.uptimerobot.com/) | Monitor the storefront and alert on failures. Keep the service key out of monitoring tools. | [Free](https://uptimerobot.com/pricing/) supports 50 monitors at five-minute intervals. A successful probe does not guarantee webhook availability or email delivery. |
| 5 | [Neon](https://console.neon.tech/) | PostgreSQL stores users, products, orders, payments and ledger entries. Flyway maintains the schema. | [Free](https://neon.com/pricing) lists 1 GB storage and 100 CU-hours monthly per project. The checked Neon endpoint ran PostgreSQL 18.7. CI uses PostgreSQL 16. |
| 6 | [Upstash Redis](https://console.upstash.com/) | Caches catalog data for 10 minutes and stores single-use OAuth codes for 60 seconds. | [Free](https://upstash.com/pricing/redis) includes 250 MB and 500,000 commands per month. Use TCP with TLS and a read/write token. |
| 7 | [Cloudflare R2](https://dash.cloudflare.com/) | Stores public previews and private originals in separate buckets. | [Standard free tier](https://developers.cloudflare.com/r2/pricing/) includes 10 GB-months, 1 million Class A and 10 million Class B operations monthly. Internet egress is free. |
| 8 | [PayOS](https://payos.vn/), [Google Cloud](https://console.cloud.google.com/), [GitHub OAuth](https://github.com/settings/developers), [Gmail](https://mail.google.com/) | VietQR checkout and signed payment notifications, social login, PDF receipts and document delivery. | Confirm payment fees and mail quotas with the accounts in use. **Render Free blocks outbound SMTP ports 25, 465 and 587** ([restrictions](https://render.com/docs/free)). Gmail SMTP on 587 requires hosting that permits SMTP or a change to an HTTPS mail API. |

## Deployment

| Location | Settings to verify |
| --- | --- |
| [Frontend CI](../../.github/workflows/frontend-ci.yml) | Runs npm CI and the Next.js production build on relevant pushes and pull requests to `main`. Deployment is managed separately in Vercel. |
| [Backend CI/CD](../../.github/workflows/backend-cicd.yml) | Tests against isolated PostgreSQL and Redis services. A successful qualifying push to `main` calls the GitHub Actions secret `RENDER_DEPLOY_HOOK`. Disable duplicate automatic deployments if the hook is the intended gate. |
| Vercel | Root directory `frontend`. Set `FEBSPACE_API_URL` and `FEBSPACE_PUBLIC_API_URL` to `https://api.nvcongquyen.tech`. The [API client](../../frontend/src/lib/api.ts) appends `/api/v1/`. Set `NEXT_PUBLIC_SUPPORT_EMAIL` before building. |
| Render | Root directory `backend`, Dockerfile `./Dockerfile`, build context `.`. Check [Spring properties](../../backend/src/main/resources/application.properties) for runtime variable names. |
| Neon and Upstash | Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`. Keep PostgreSQL SSL enabled. Set `REDIS_HOST` to the bare TCP host, `REDIS_PORT` to the console port, `REDIS_PASSWORD` to the token and `REDIS_SSL_ENABLED=true`. |
| R2 | Set `R2_PUBLIC_BUCKET=febspace-public`, `R2_PRIVATE_BUCKET=febspace-private00` and `R2_PUBLIC_BASE_URL=<legacy media origin>`. Configure `R2_ENDPOINT`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` on Render. Scope [Object Read & Write](https://developers.cloudflare.com/r2/api/tokens/) to both buckets. |

Keep credentials in provider secret stores and the ignored local `.env.local`. Never paste passwords, access tokens or deploy hook URLs into this document. A docs-only push skips both GitHub Actions workflows.

## Server access

1. Set one production `FEBSPACE_SERVICE_KEY` on both Vercel (Production) and Render. Generate 32 random bytes as 64 hex characters. Keep this key separate from the JWT secret and from preview deployments.
2. Set `FEBSPACE_API_URL=https://api.nvcongquyen.tech` on Vercel. Deploy Next.js first so it sends the header before Spring starts requiring it. Use a TCP health check on Render if the existing HTTP health check targets a protected endpoint.
3. Deploy Spring Boot. It refuses to start without a valid key. Verify that the storefront works and a direct request for `/api/v1/products` returns 404. User JWTs and ownership checks still apply.
4. Test both social logins and a signed PayOS notification. Only the GET routes for Google and GitHub redirects and the signed PayOS POST bypass the service key. The API host remains reachable over HTTPS.

## Callbacks

Use these production targets when configuring the provider dashboards. Confirm each saved URL after a domain change.

| Setting | Production URL |
| --- | --- |
| PayOS webhook, signed POST | `https://api.nvcongquyen.tech/api/v1/payments/webhook` |
| Render `PAYOS_RETURN_URL` | `https://febspace.nvcongquyen.tech/orders/success` |
| Render `PAYOS_CANCEL_URL` | `https://febspace.nvcongquyen.tech/orders/cancel` |
| Google authorized redirect URI | `https://api.nvcongquyen.tech/login/oauth2/code/google` |
| GitHub authorization callback URL | `https://api.nvcongquyen.tech/login/oauth2/code/github` |
| Render `OAUTH2_REDIRECT_URI` | `https://febspace.nvcongquyen.tech/auth/callback` |

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Shop is empty or unavailable | Open [the storefront](https://febspace.nvcongquyen.tech/shop) and verify catalog loading. A direct API request should return HTTP 404. Check Render logs, Flyway history and Redis TLS if it fails. |
| Payment stays pending | Check the signed webhook in PayOS and the Render logs. A browser redirect cannot confirm payment. Verify the order reference and amount before asking a buyer to retry. |
| Payment succeeded but email is missing | Check the order's `delivered_at`, private R2 access, mail transport and SMTP restrictions. Verify both the receipt and original attachment with a test order. |
| An older document cannot be downloaded | New keys start with `documents/`. Legacy keys still use local files. Check the original file before migrating the object and updating its key. |
| Render did not deploy | Check the commit SHA, backend path filters, test results and deploy hook secret. A successful hook request only starts the deploy. Check the result in Render. |

When a domain, bucket, plan or deployment target changes, update the relevant row here and verify it against the provider dashboard.
