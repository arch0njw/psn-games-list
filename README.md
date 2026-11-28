# PSN Games List

A locally-run web app that fetches your PlayStation Network game library
and purchase history, merges them, and presents a sortable/filterable list.
You can export the currently filtered list to a print-friendly PDF, and
remove titles to a separate Graveyard view without losing them. Personal-use
tool, not a hosted service — see
[docs/application-overview.md](docs/application-overview.md) for the
architecture.

## Prerequisites

You need a working Node.js + pnpm environment and `git`. If you're on
Windows, do all of this inside **WSL** (Ubuntu), not a native Windows shell
— Node's file watchers behave badly on the Windows filesystem, and this
project's dev servers assume a Linux-like environment.

1. **git** — usually preinstalled on Linux/WSL; on Ubuntu: `sudo apt install git -y`
2. **nvm** (Node version manager) — don't install Node directly via `apt`:
   ```bash
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
   source ~/.bashrc
   ```
3. **Node 20+**:
   ```bash
   nvm install --lts
   nvm alias default node
   node --version   # v20.x or later
   ```
4. **pnpm 9+**:
   ```bash
   npm install -g pnpm
   pnpm --version
   ```
5. **VS Code** with the **WSL extension** (if on Windows) — lets VS Code run
   inside your Linux environment. Open the project with `code .` from inside
   WSL; you should see "WSL: Ubuntu" in VS Code's bottom-left corner.

Clone the repo **inside WSL's own filesystem** (e.g. `~/projects/`), not
under `/mnt/c/...` — working across the Windows/Linux filesystem boundary is
significantly slower and can cause file-watcher issues.

## Setup

```bash
git clone <this repo's URL>
cd psn-games-list
pnpm install
```

Copy the env templates (both are gitignored, safe to edit locally):

```bash
cp packages/server/.env.template packages/server/.env
cp packages/client/.env.template packages/client/.env
```

The defaults work as-is for local development — you shouldn't need to
change anything unless you're changing ports. The server actually only
reads `PORT` and `DATA_DIR` (unset = defaults) from its `.env`; the other
template values are unused legacy fields.

## Running it

```bash
pnpm dev
```

This runs the server (`http://localhost:3001`) and client (Vite, usually
`http://localhost:5173` — it auto-increments if that port's busy) in
parallel. Open whatever URL Vite prints.

Other commands (run from the repo root):

| Command | What it does |
|---|---|
| `pnpm dev` | Start server + client together, for local development |
| `pnpm build` | Build all packages |
| `pnpm test` | Run all tests (Vitest, server + client) and write an HTML report to `test-results/index.html` |
| `pnpm typecheck` | TypeScript check across all packages |

## Connecting your PSN account

The app loads into an empty library view on first run — this is expected,
not an error. Open the hamburger menu → **Config: Games**, and follow the
in-app instructions: log into playstation.com, then (in the same browser
tab) visit a PSN endpoint that hands back a short-lived credential, paste it
into the form, and click **Fetch library**. Full detail is on that page
in-app; it changes based on what PSN currently requires, so it's kept there
rather than duplicated here.

Purchase history (**Config: Transactions**) is a known unfinished feature —
see the in-app explanation on that page and
[docs/application-overview.md](docs/application-overview.md) for why.
Manually-ingested transaction batches (see that page's fallback steps) show
up under **Import History**.

## Other pages

- **Graveyard** — removing a title from the library view sends it here
  instead of deleting it; restore it from the Graveyard page to bring it
  back.
- **Import History** — log of manually-ingested transaction batches (see
  "Connecting your PSN account" above).

## Where things live

- `packages/server` — Express API, PSN integration, local flat-file storage
- `packages/client` — React UI (Vite + Tailwind + TanStack Query/Table)
- `packages/shared` — shared TypeScript types, no build step

Local data (your synced library, tokens, etc.) is stored under `/data` at
the repo root, gitignored — never committed, never leaves your machine.
