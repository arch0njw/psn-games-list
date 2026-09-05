# Application Overview — PSN Games List

Architecture reference for this codebase. Written to let a new session (or a
new contributor) understand why the app is shaped the way it is and rebuild
its mental model from scratch, without needing prior conversation history.

For day-to-day setup, see the root [README.md](../README.md). This document
is about *why* the architecture looks like this, not *how to run it*.

## Purpose

A personal, single-user, locally-run web app that fetches your own
PlayStation Network game library and purchase history, merges them, and
presents a sortable/filterable table. Not a hosted service — there is
deliberately no authentication/authorization layer for multiple users; "auth"
in this codebase means "the one credential this tool needs to talk to PSN on
your behalf," not user accounts.

## Stack and monorepo layout

pnpm workspace, three packages:

- **`packages/server`** — Express 5, TypeScript, ESM (`"type": "module"`,
  `NodeNext` module resolution — required because `lowdb@7` is ESM-only).
  Talks to PSN, persists to flat JSON files, exposes a small REST API to the
  client.
- **`packages/client`** — React 18, Vite, Tailwind CSS v4, TanStack Query
  (server state) + TanStack Table (the library grid), React Router v6.
- **`packages/shared`** — TypeScript type definitions only, no build step.
  Consumed as raw `.ts` source via a `paths`/alias mapping in both the
  server's `tsconfig.json` and the client's `vite.config.ts` — there is no
  compiled `dist` for this package to get out of sync.

Server and client are two separate dev processes (`pnpm dev` runs both in
parallel via `--filter`), talking over HTTP — the client has no direct
access to PSN or to disk.

## Data flow, end to end

```
PSN (GraphQL, persisted queries)
   │  fetched by packages/server/src/psn/*.ts
   ▼
DbService (lowdb, flat JSON files under /data, gitignored)
   │  read/written via packages/server/src/routes/*.ts
   ▼
REST API (Express, packages/server/src/index.ts)
   │  fetched by packages/client/src/features/*/use*.ts (TanStack Query hooks)
   ▼
React UI (packages/client/src/features/*, routed via App.tsx)
```

There is no build-time or server-side rendering step for the client beyond
Vite's dev/prod bundling — it's a standard SPA calling a REST API.

## External integration: PSN's GraphQL API

PSN's actual API is an internal GraphQL endpoint
(`https://web.np.playstation.com/api/graphql/v1/op`) using **persisted
queries**: instead of sending a GraphQL query body, the client sends
`operationName`, `variables`, and a `sha256Hash` of the query PSN's own web
client would have sent. There's no public schema or docs for this — hashes
are reverse-engineered by opening devtools on a real PSN web page and
inspecting the network request. The `psn-api` npm package wraps a few of
these calls (`getPurchasedGames`, `getRecentlyPlayedGames`) but not
transaction history, so `packages/server/src/psn/psnGraphql.ts` reimplements
the same persisted-query calling convention `psn-api` uses internally, for
endpoints it doesn't cover.

**Two endpoints matter here, and they use two different auth mechanisms:**

1. **`getPurchasedGameList`** (library) — works over a normal OAuth bearer
   token, obtained via the NPSSO flow: user logs into playstation.com,
   visits `https://ca.account.sony.com/api/v1/ssocookie` in the same
   browser tab (returns `{ npsso, expires_in }` as JSON), pastes the
   `npsso` value into the app, which exchanges it via `psn-api`'s
   `exchangeNpssoForAccessCode` + `exchangeAccessCodeForAuthTokens` for an
   access token (scope `psn:mobile.v2.core psn:clientapp`, ~60 day NPSSO
   validity). **This path is fully working**, verified against a real
   account (213/213 titles synced).
2. **`transactionHistoryRetrieve`** (purchase history) — belongs to PSN's
   *web-commerce* stack, not the mobile API. Calling it with the OAuth
   token from step 1 fails: `"access token does not contain the required
   scope(s)"`. This endpoint appears to authenticate via browser session
   cookies (observed on `library.playstation.com` /
   `web-commerce-anywhere.playstation.com`), not a bearer token at all.
   **This path is unimplemented/blocked** — the fetch code exists
   (`packages/server/src/psn/transactionHistory.ts`) and is unit-tested
   against mocked fixtures, but has never successfully returned real data.
   Solving this means first figuring out what credential that session
   actually needs, then building a second credential-entry flow analogous
   to the NPSSO one.

## Data model

Two raw PSN shapes matter, and how they relate to each other is the crux of
this app's design:

- **`PurchasedGame`** (from `getPurchasedGameList`) — one row per **platform
  entitlement**. Key fields: `titleId` (platform-specific, e.g.
  `CUSA34422_00` for a PS4 copy, `PPSA02261_00` for the PS5 copy of the
  *same* game), `productId` (shared across a title's platform variants —
  e.g. one cross-buy purchase has ONE `productId` but TWO `titleId`s), `name`,
  `platform`, `image.url`. No purchase date, no price, no release date.
- **`Transaction`** (from `transactionHistoryRetrieve`) — one row per
  checkout, which can bundle multiple `productPurchases`. Each purchase has
  a `skuId` shaped `<productId>-<versionSuffix>` — stripping the trailing
  segment recovers the same `productId` string the library endpoint uses.
  Also carries `date` (purchase date), `releaseDate` (present but observed
  `null` in every real sample so far), and price fields.

**The join key is `productId`, never `titleId`** — `titleId` never appears
in transaction data at all, and is platform-specific, so it can't correlate
a purchase to both platform copies of a cross-buy title. This was discovered
empirically by comparing real sample responses from both endpoints, not
assumed.

**Join semantics**: left join, library-driving. Every owned entitlement
(from `getPurchasedGameList`) is kept regardless of whether a matching
transaction exists; transaction data (filtered to
`invoiceType: PRODUCT_PURCHASE` + `skuType: STANDARD`, to drop subscriptions
and wallet transactions) only enriches. A library row with no matching
transaction is normal, not an error (pre-transaction-history purchases,
redeemed codes, etc.).

**Row granularity decision**: the library table shows one row **per platform
entitlement** (`titleId`), not one row per game with platforms folded
together — this was an explicit product decision to support filtering by
platform (e.g. "just show my PS4 games").

**Current implementation status**: the shared package's `LibraryRecord`/
`TransactionRecord` types are a narrowed, lossy projection of the real PSN
shapes above (only the fields the UI currently needs). The intended target
(not yet built) is to store the full raw PSN responses verbatim in their own
collections, and compute the narrow, UI-facing shape from them — so nothing
fetched from PSN is ever silently discarded. Local storage is a set of flat
JSON files under `/data` (gitignored, one file per lowdb collection),
managed by `packages/server/src/db/DbService.ts`.

## Server design

- `src/index.ts` — Express app setup: CORS (reflects any `http://localhost:*`
  origin, since Vite's dev port drifts whenever the default is taken — not a
  security boundary, this app never leaves localhost), route mounting,
  `DbService` initialization.
- `src/db/DbService.ts` — the only thing that touches disk. Each logical
  collection (`library`, `transactions`, `played`, `auth`, `removed`) is its
  own lowdb-backed JSON file. Built directly on `Low`/`JSONFile` rather than
  lowdb's `JSONFilePreset` helper, because the preset silently swaps to an
  in-memory adapter under `NODE_ENV=test` and never persists a freshly
  created file to disk either way — both defeat durability testing.
- `src/routes/*.ts` — thin Express routers, one per resource
  (`auth`, `library`, `sync`, and a `graveyard` router colocated in
  `library.ts`). No business logic beyond request validation lives here;
  actual PSN-calling logic lives in `src/psn/*.ts`.
- `src/psn/*.ts` — PSN API integration. `psnGraphql.ts` is the shared
  persisted-query calling convention; `library.ts` and
  `transactionHistory.ts` are per-endpoint fetchers with their own response
  typing and pagination logic, independently unit-tested against mocked
  `psn-api` `call()` responses built from real captured payloads.
- **"Removed" (graveyard) is a durable exclusion, not a soft-delete flag on
  the library record.** A separate `removed` collection holds removed
  records; `DbService.getAllLibraryRecords()` filters against it. This means
  a removal survives re-running a full library sync — PSN will keep
  reporting a removed item (e.g. a bundled non-game app) as owned, and the
  app will keep hiding it, until explicitly restored from the graveyard.

## Client design

- **Routing** (`App.tsx` + `components/Layout.tsx`): the library view is the
  default route, loaded with no auth gate — an empty library on first run is
  expected, not an error state. A persistent hamburger nav (stays open
  across navigation, only closes on explicit toggle) reaches Config: Games,
  Config: Transactions, and Graveyard.
- **Feature-folder structure** under `src/features/`: `auth`, `library`,
  `sync`, `config`, `graveyard` — each owns its own TanStack Query hooks
  (`use*.ts`) and, where relevant, its page component. No global state
  management beyond TanStack Query's cache; mutations invalidate the
  relevant query keys (e.g. removing a library item invalidates both
  `['library']` and `['graveyard']`).
- **`LibraryView.tsx`** is the most structurally complex piece: a TanStack
  Table instance (sorting, global text filter, pagination) combined with a
  client-side pre-filter (platform facet selection) applied to the `data`
  array before it enters the table — i.e. the sidebar facet isn't
  implemented via TanStack Table's own column-filter API, it's a simpler
  manual filter layered in front of it. Facet counts are computed from the
  *whole* unfiltered library, not dynamically recomputed against the search
  box or other active filters — a deliberate simplification.
- **Styling**: Tailwind v4, configured via `@theme` tokens in `index.css`
  (a dark purple/blue palette: `bg`, `surface`, `surface-alt`, `border`,
  `text`, `muted`, `accent`, `accent-hover`, `accent-2`, `danger`,
  `success`). No light-mode variant — this app is dark-mode-only by design,
  not a preference toggle.

## Known environment quirk

This project is developed on a WSL-mounted Windows drive (`/mnt/d/...`).
inotify doesn't reliably propagate file-change events across that mount, so
both dev-server watchers need polling explicitly enabled: the server's `dev`
script sets `CHOKIDAR_USEPOLLING=true` for `tsx watch`, and
`packages/client/vite.config.ts` sets `server.watch.usePolling`. Without
these, file edits silently fail to trigger a restart/HMR — the process looks
fine, it's just not seeing your changes.

## Known architectural gaps (as of this writing)

- Transaction history fetch is blocked (see above) — no purchase date,
  release date, or the `GameRecord` join exists in practice yet, even though
  the join design is fully specified.
- No image caching — `LibraryRecord.imageUrl` is a live hot-linked PSN CDN
  URL, not downloaded/served locally. Intended to change (avoid embedding
  third-party URLs directly in the client), not yet built.
- No refresh-token flow — `psn-api`'s `exchangeRefreshTokenForAuthTokens` is
  captured but never called; NPSSO token expiry requires a fresh manual
  paste.
- Played-state tracking (both a PSN-reported signal and a manual
  user-confirmed checkbox, plus a free-text comment field) is designed but
  not implemented.
