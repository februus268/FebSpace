# FebSpace · Phase 1

These captures show the production build running locally in Chromium with a delayed test API. Customer details, documents, payments, failures and prices are fixtures. The uploads were intercepted locally. No customer account, live payment or production R2 object was used.

| Feature | Evidence |
| --- | --- |
| 1.1 Shimmer | [Shop loading](01-loading.png) · [Product grid](02-hover.png) |
| 1.2 Global progress | [Navigation recording from the loading implementation](../loading/febspace-loading.gif) |
| 1.3 Notifications | [Confirmed payment](08-toast.png) · [Cover upload](15-upload.png) |
| 1.4 Pending actions | [Login](06-busy.png) · [Preparing checkout](07-checkout.png) |
| 1.5 Micro-interactions | [Hovered card](02-hover.png) · [Success indicator](08-toast.png) |
| 1.6 Cache and images | [Measured requests and image sizes](report.json) · [After repricing](16-updated.png) |
| 1.7 Recovery and empty states | [Empty search](03-empty.png) · [HTTP 503](04-error.png) · [Missing page](05-not-found.png) · [No orders](09-orders.png) |
| 1.8 Mobile | [Shop](10-mobile.png) · [Filter drawer](11-filters.png) · [Purchase action](12-product.png) · [Tracking](13-track.png) · [Admin](14-admin.png) |

## What the checks cover

- Load the same shop URL twice. The cumulative public product API call count stays at one. Search terms, requests by product ID and buyer data bypass the shared Next.js cache. Verify the new price on a fresh shop request after an admin save.
- Submit one test purchase and open order history twice. All three requests to the orders endpoint carry authentication. Public product reads carry no buyer token.
- Upload an 1800 × 1400 PNG in the editor. Inspect the multipart request for the original image and three WebP variants. The separate Spring storage test checks the object paths and cache headers against a local HTTP server.
- On a 390 px viewport, open the drawer, select a filter, and check the purchase action, account, tracking and admin views for horizontal overflow. Repeat the product card check with reduced motion enabled.

The local Spring suite passed 86 tests with PostgreSQL and Redis. Chromium also checked the document width on Home, Shop, About, Account, product detail, checkout, tracking, login and admin at 320, 360, 390, 768, 1024 and 1440 px. All 54 checks passed.

## Operational notes

The storefront caches public lists and product details for 60 seconds with tag invalidation on admin saves. Redis uses the existing ten-minute TTL for default and popular lists and product details. Direct changes outside the storefront may require cache expiry or invalidation. Checkout reads current prices by product ID or from the buyer's order.

New covers use unique R2 directories. Each stores the original and WebP renditions bounded by 240, 720 and 1600 pixels. Public uploads request a seven-day browser cache and a thirty-day shared cache. CDN rules may override these headers. Old URLs continue to work. Re-upload a legacy cover to generate its renditions.
