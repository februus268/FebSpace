# FebSpace catalog media

The default production path is the Vercel CDN, Next.js, Spring and R2. Vercel can share successful published media for up to 60 seconds. The storefront adds a product revision to media URLs so an edit uses a fresh entry. An old URL may work until its entry expires.

This optional Worker replaces that path for `/media/*` only when the storefront hostname is [proxied by Cloudflare](https://developers.cloudflare.com/workers/configuration/routing/routes/). It uses the [Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) at the receiving location. On a miss it checks the published catalog by product ID with Spring, then streams bytes from the [R2 binding](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/). It never binds the paid documents bucket. Draft cover requests pass through to the authenticated Next.js handler.

## Verify locally

Run from this directory with Node 22.

```sh
node --test index.test.mjs
npx wrangler@4 deploy --env production --dry-run
```

## Activate only after checking the storefront DNS and TLS configuration

1. Verify the proxied storefront still serves the Vercel project over HTTPS. A DNS-only Vercel hostname cannot use a Worker Route. Leave the Vercel path active if proxying is unsuitable.
2. Confirm the catalog bucket is `febspace-public`. Disable its public development URL and custom domains. Keep the private originals bucket separate.
3. Authenticate Wrangler with the account that owns the zone and bucket. Configure `FEBSPACE_SERVICE_KEY` as a Worker secret matching Render. Never put its value in source control. Use `npx wrangler@4 secret put FEBSPACE_SERVICE_KEY --env production` before activating the route.
4. Run `npx wrangler@4 deploy --env production`. Verify a published cover and preview twice at the same location. Expect `X-Media-Cache: MISS`, then `HIT`. Confirm an anonymous draft request fails. Check the storefront, sign-in and checkout page without placing an order.
5. To roll back, remove just the media Worker route. Vercel still serves the original paths. Keep R2 private.
