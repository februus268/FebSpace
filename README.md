![FebSpace — Personal Digital Storefront & Automated PayOS Revenue Ledger](docs/banner.svg)

# FebSpace

*Personal Digital Storefront & Automated PayOS Revenue Ledger*

![Status – In Development](docs/assets/badges/status.png) ![Java 21](docs/assets/badges/java.png) ![Spring Boot 4.2.1](docs/assets/badges/spring-boot.png) ![Gradle 9.9.4](docs/assets/badges/gradle.png) ![sqlc](docs/assets/badges/sqlc.png) ![Flyway](docs/assets/badges/flyway.png) ![PostgreSQL 19](docs/assets/badges/postgresql.png) ![Redis](docs/assets/badges/redis.png) ![Docker Compose](docs/assets/badges/docker-compose.png)

![Next.js App Router](docs/assets/badges/nextjs.png) ![TypeScript](docs/assets/badges/typescript.png) ![Tailwind CSS](docs/assets/badges/tailwindcss.png) ![shadcn/ui](docs/assets/badges/shadcn-ui.png) ![React](docs/assets/badges/react.svg) ![Magic UI](docs/assets/badges/magic-ui.svg) ![Motion](docs/assets/badges/motion.svg) ![Radix UI](docs/assets/badges/radix-ui.svg) ![Lucide](docs/assets/badges/lucide.svg)

![Vercel](docs/assets/badges/vercel.svg) ![Render](docs/assets/badges/render.svg) ![Neon](docs/assets/badges/neon.svg) ![Upstash](docs/assets/badges/upstash.svg) ![Cloudflare R2](docs/assets/badges/cloudflare-r2.svg) ![Resend](docs/assets/badges/resend.svg) ![GitHub Actions](docs/assets/badges/github-actions.svg) ![PayOS QR](docs/assets/badges/payos.png)

FebSpace is my personal storefront for digital documents, templates, source code, and study guides. Readers can claim free resources or buy original work by scanning a PayOS QR code. Completed orders grant access to downloads in the reader’s library.

## Checkout and revenue

The store records the price in whole Vietnamese đồng (VND) when the customer places an order. Later price changes leave that order unchanged.

| Checkout | Order | Payment | Revenue ledger |
| --- | --- | --- | --- |
| Free resource | Completed immediately | None | No entry |
| Paid resource | Pending until a verified PayOS webhook confirms payment | One payment per order | One credit on success |
| Expired QR code | Pending order cancelled | Failed | No entry |

## Project status

The Spring Boot backend supports JWT authentication and PayOS checkout. The Next.js storefront reads published documents, prices in VND, profiles and order history from Spring. Checkout creates one order per document and displays VietQR for paid orders.

The following design documents are available in Vietnamese.

- [Product requirements and acceptance criteria](docs/01-prd.md)
- [System architecture, ERD, and order lifecycle](docs/02-system-design.md)
- [API specification](docs/03-api-specification.md)

## Run locally

Generate a separate key per environment with `openssl rand -hex 32`. Store the same local `FEBSPACE_SERVICE_KEY` in the root `.env.local` and `frontend/.env.local`. Restart both servers after changing it. The Next.js server sends the key to Spring in `X-FebSpace-Key`. Never put it in a `NEXT_PUBLIC_` variable, a browser request or a URL. See [production rollout](docs/en/infrastructure.md#server-access).

### Frontend

[Magic UI](https://github.com/magicuidesign/magicui) components are adapted in [shared/magicui](frontend/src/shared/magicui) alongside [shadcn/ui](frontend/src/shared/ui). The storefront uses Grid Pattern, Interactive Hover Button, Magic Card and Number Ticker. Motion respects the visitor’s reduced motion setting.

With Node.js 22 and npm installed, run these commands from the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Start the backend for the catalog, sign-in and order history. An empty database shows an empty catalog until a document is published.

Set `NEXT_PUBLIC_SUPPORT_EMAIL` in `frontend/.env.local` to the public support inbox before starting or building Next.js. Rebuild after changing the address. The About form prepares a draft in the visitor’s email app. The visitor sends it.

Run `npm run typecheck` to check types and `npm run build` to build for production.

### Backend

Install Java 21, Docker Compose, and sqlc. The repository includes the Gradle Wrapper and configures the sqlc-gen-java WASM plugin. The [backend build](backend/build.gradle) uses Spring Boot 4.2.1. The target database and cache versions are PostgreSQL 19 and Redis 7.

If you do not have a `.env.local` file, copy `.env.example` to `.env.local` and set your connection details. For an existing PostgreSQL volume, use the credentials you supplied when you initialized it.

Run these commands in Bash from the repository root. Spring reads the root `.env.local` as Java properties when launched from `backend/`.

```bash
docker compose --env-file .env.local up -d postgres redis
cd backend
sqlc generate
sqlc vet
./gradlew compileJava
./gradlew test
./gradlew bootRun
```

Flyway creates the FebSpace tables and migration history in the default PostgreSQL schema (usually `public`) of the configured database (default `febspace_db`). The database user needs permission to create tables in that schema. Keep existing schemas and volume data intact. Setting a baseline of 1 on a new schema skips the initial migration.

When using a separate SQL client, connect to the same database and run `SELECT current_schema();` to check the active schema.

### Upstash Redis

For Upstash, open the database in [Upstash Console](https://console.upstash.com/) and choose **Connect → TCP**. Set these variables in the root `.env.local` or in the backend deployment environment.

| Variable | Value |
| --- | --- |
| `REDIS_HOST` | TCP hostname only, without a scheme or port |
| `REDIS_PORT` | TCP port shown in the console, usually `6379` |
| `REDIS_PASSWORD` | Read/write token for the default user |
| `REDIS_SSL_ENABLED` | `true` |

Restart Spring Boot after changes. The backend uses Redis for the catalog cache and single-use OAuth sign-in codes. Keep the token out of frontend variables and Git. For local Redis, use `localhost`, leave the password empty and set `REDIS_SSL_ENABLED=false`.

### Email, Google and GitHub sign-in

Set a private `JWT_SECRET` of at least 32 bytes and the Google and GitHub client IDs and secrets in the root `.env.local`. Run both servers and Redis. Use `http://localhost:3000/login` or `http://localhost:3000/register`. Keep the same browser hostname throughout sign-in.

| Setting | Local URL |
| --- | --- |
| Google authorized redirect URI | `http://localhost:8080/login/oauth2/code/google` |
| GitHub authorization callback URL | `http://localhost:8080/login/oauth2/code/github` |
| Spring `OAUTH2_REDIRECT_URI` | `http://localhost:3000/auth/callback` |

Next.js uses `FEBSPACE_API_URL` for server requests and `FEBSPACE_PUBLIC_API_URL` for browser redirects when the backend has a separate public address. Set these in `frontend/.env.local` for custom hosts. Keep provider secrets on the backend.

Spring redirects to the frontend with a single-use code valid for 60 seconds. The callback exchanges it using a browser-specific verifier and sets the HttpOnly session cookie. Accounts with the same email across providers are not automatically linked. Use the original sign-in method for an existing account.

### Store administration

Sign in with an active ADMIN account and open `/admin` from the profile page. Registration only creates CUSTOMER accounts. Grant the store owner role separately through your administrator provisioning process.

Upload one private PDF, ZIP or FIG per product (up to 25 MB), specify a whole VND price, and use separate public URLs for the cover and preview. New documents default to draft. Publishing makes them available in the shop. Archiving stops new purchases and preserves existing downloads. Replacing an original preserves the previous object.

The overview uses Vietnam time and reports ledger entries for the selected month. Orders show the PayOS order code and transfer reference for reconciliation. The ledger is read-only.

### PayOS checkout

Set the following environment variables for the backend before starting it. Keep merchant credentials out of Git and frontend builds.

| Variable | Purpose |
| --- | --- |
| `PAYOS_CLIENT_ID` | Merchant channel client ID |
| `PAYOS_API_KEY` | Merchant channel API key |
| `PAYOS_CHECKSUM_KEY` | Signing key for the same channel |
| `PAYOS_RETURN_URL` | Storefront URL ending in `/orders/success` |
| `PAYOS_CANCEL_URL` | Storefront URL ending in `/orders/cancel` |

Register `https://<public-backend-host>/api/v1/payments/webhook` in the PayOS dashboard. The endpoint accepts signed JSON via POST without a user token. The server verifies the [PayOS signature](https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/) before applying the payment. Redirects never confirm payment.

For local testing, start the backend on port 8080 and run `node scripts/webhook-tunnel.mjs` from the repository root with Node.js and `cloudflared` installed. Keep the process running. Only register the URL printed after `PayOS webhook verified`. The check posts empty JSON and expects FebSpace to reject it. PayOS still needs to verify its signed sample. The proxy accepts only JSON POST requests up to 1 MiB on the webhook path.

If Quick Tunnel returns `ENOTFOUND`, [create a dedicated Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/) and route its public hostname to `http://127.0.0.1:8787`. Set `WEBHOOK_HOSTNAME` to that hostname without a scheme or path and supply the tunnel token privately in Bash.

```bash
export WEBHOOK_HOSTNAME=hooks.example.com
read -rs -p 'Cloudflare tunnel token: ' TUNNEL_TOKEN
echo
TUNNEL_TOKEN="$TUNNEL_TOKEN" node scripts/webhook-tunnel.mjs
unset TUNNEL_TOKEN
```

To test an existing tunnel from a second terminal, run `WEBHOOK_HOSTNAME=webhook.nvcongquyen.tech node scripts/webhook-tunnel.mjs --check` with your public hostname. No tunnel token is needed for this check. If local DNS fails, the probe retries using Cloudflare DNS over HTTPS and still verifies the certificate against the original hostname. A successful probe confirms connectivity. PayOS must still validate its signed notification.

Send a customer bearer token and `{"productId":"<uuid>"}` to `POST /api/v1/orders`. For a paid order, use `data.payment.checkoutUrl` or render `data.payment.qrCode` as a QR code. When recovering a link from its PayOS ID, the QR value can be null. Poll `GET /api/v1/orders/{id}` to check the order status.

If checkout returns 503, check the backend configuration and retry the same product while the order is valid. The backend reuses the pending payment and checks PayOS before retrying a link request. Investigate webhook conflicts (409) against the provider's records before making any manual adjustments.

### Private downloads

Create a private Cloudflare R2 bucket with public access disabled. Set `R2_PRIVATE_BUCKET` (default `febspace-private`) separately from `R2_PUBLIC_BUCKET`. The backend uses `R2_ENDPOINT`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` to read, write and clean up uploads. New originals use keys under `documents/`. Email delivery and authenticated downloads read the same object.

Existing local files keep their original keys. Keep `backend/private/` available when starting the server from `backend/`, or set `STORAGE_ROOT_DIR` to the absolute path of a private directory outside the web root. Keep the directory writable only by trusted administrators. For example, a product with `storageKey` equal to `private/books/guide.pdf` uses `books/guide.pdf` under this directory.

Send a customer bearer token with `GET /api/v1/orders/{id}/download`, using the order UUID. The backend streams the file as an attachment with `Cache-Control: no-store`. Only the active owner of that completed, unrefunded order can download the file. Archiving the product preserves access.

## Data layer development

Edit the [SQL queries](backend/src/main/resources/sql) and run `sqlc generate` from `backend`. Preserve the [WASM plugin configuration](backend/sqlc.yml) and Java package. Once V1 has been deployed, add a new versioned migration for each schema change. Use a single JDBC connection and transaction for operations that span multiple queries.

The integration test applies Flyway migrations to a randomly named schema, exercises the JDBC queries, and removes the test schema afterward. It requires a running PostgreSQL instance and permission to create schemas.

Flyway reports PostgreSQL 18 as its latest verified version. The migration and integration test have also passed on PostgreSQL 19.0.
