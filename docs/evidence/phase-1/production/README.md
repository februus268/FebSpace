# Production verification

Chromium opened [FebSpace](https://febspace.nvcongquyen.tech) after frontend deployment `dc4aa0e`. These are captures of the public site, separate from the [local scenarios](../README.md).

| Check | Capture |
| --- | --- |
| Shop at 1360 px | [Empty catalog](production-shop.png) |
| Filter drawer at 390 px | [Open drawer](production-filters.png) |
| Select Free | [Active filter](production-filtered.png) |
| Search for a missing title | [Empty search](production-empty.png) |

[Browser results](production.json) record final HTTP responses after redirects. The guest tracking request landed on the login page, and a missing page returned HTTP 404. The first Shop check displayed an error. Subsequent requests and a repeat browser run showed an empty catalog. The mobile test waited for hydration before opening the filter drawer.

No live order, upload or payment was created. The backend workflow triggered Render. The browser checks cannot identify the running backend revision.
