# NestJS as an MCP Server

A worked example of exposing a NestJS application as a
[Model Context Protocol](https://modelcontextprotocol.io) (MCP) server. The
**same domain** (an in-memory product catalog) is exposed **two ways**, so you
can see the trade-off for yourself:

| App                            | How                                                                                            | What it shows                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`apps/raw-sdk`](apps/raw-sdk) | [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk) directly | What's actually on the wire — the handshake, session handling, manual tool registration. No third-party runtime dependency beyond the official SDK. |
| [`apps/rekog`](apps/rekog)     | [`@rekog/mcp-nest`](https://github.com/rekog-labs/MCP-Nest) decorators                         | The ergonomic path — `@Tool` providers, auto-discovery, Zod validation, DI. A thin wrapper **over the same official SDK**.                          |

Both adapt the identical [`packages/domain`](packages/domain) facade. That's the
core idea: **MCP is just a transport over business logic you already have.**

```
packages/domain   ← in-memory catalog + business logic (no Nest, no MCP)
        ▲   ▲
        │   └────────────┐
apps/raw-sdk         apps/rekog
  (official SDK)      (@rekog/mcp-nest)
```

## Which approach should you use?

NestJS ships **no** official MCP library — the only "official" artifact is the
protocol's own SDK. The community-standard wrapper is `@rekog/mcp-nest`: MIT
licensed, actively maintained, and itself a thin layer **over**
`@modelcontextprotocol/sdk`, so the protocol-critical code is the same SDK either
way. Having both side by side lets you weigh the options concretely:

- **raw SDK** — no extra runtime dependency; you own the Streamable HTTP session
  plumbing. Best when you want full control or minimal dependencies.
- **`@rekog/mcp-nest`** — far less boilerplate; tools are decorated provider
  methods and discovery/validation/transport are handled for you. Best when you
  want to move fast and are comfortable taking a small, maintained dependency.

## Prerequisites

- **Node ≥ 20** (tested on Node 24)
- **pnpm 11** — see the next section if you don't have it

### pnpm and Corepack

This repo uses [pnpm](https://pnpm.io) as its package manager, pinned via the
`packageManager` field in the root `package.json`:

```json
"packageManager": "pnpm@11.5.2"
```

[Corepack](https://nodejs.org/api/corepack.html) is the tool — shipped with
Node.js — that reads that field and runs the exact pinned version of pnpm for
you, so everyone uses the same one without a global install. It is distributed
with Node but disabled by default, so you enable it once:

```bash
corepack enable
```

After that, running `pnpm` in this directory automatically uses pnpm 11.5.2. If
you'd rather not use Corepack, install pnpm any other way (e.g.
`npm install -g pnpm`) — Corepack is just the lowest-friction option.

### pnpm workspaces

This is a **pnpm workspace** (a monorepo): one `node_modules` install at the root
manages several packages. Membership is declared in
[`pnpm-workspace.yaml`](pnpm-workspace.yaml):

```yaml
packages:
  - packages/*
  - apps/*
```

That gives three packages — `packages/domain`, `apps/raw-sdk`, `apps/rekog` —
and the apps depend on the domain through the workspace protocol:

```json
"@nestjs-mcp/domain": "workspace:*"
```

`workspace:*` tells pnpm to link the **local** `packages/domain` rather than
download anything from a registry, so a change to the domain is immediately
available to both apps (after a rebuild — see [Setup](#setup)). Commands run
across the workspace with `pnpm -r <script>` (every package) or
`pnpm --filter <name> <script>` (one package).

## Setup

```bash
pnpm install
pnpm build:domain   # apps import the domain's compiled dist/, so build it first
```

> The domain is a real package consumed via `workspace:*` — the apps import its
> compiled `dist/`, not its source. So a change to `packages/domain` is only
> visible to the apps after the domain is rebuilt. The `pnpm dev:*` commands
> below do that for you automatically; you only need a manual `pnpm build:domain`
> for the one-off build above or before `pnpm start:*`.

## Run

For day-to-day development, one command per app watches **and** hot-reloads
everything — the app _and_ the shared domain:

```bash
pnpm dev:raw     # raw-sdk app  → http://localhost:3001
pnpm dev:rekog   # rekog app    → http://localhost:3002
```

Edit anything under `apps/<app>/src` **or** `packages/domain/src` and the running
server restarts with your change — no manual rebuild. Each `dev:*` runs three
watchers via [`concurrently`](https://www.npmjs.com/package/concurrently): a
`tsc --watch` for the domain, a `tsc --watch` for the app, and a `node --watch`
runner that reloads the process whenever either one re-emits. (Yes, the domain
watcher rebuilds automatically — `node --watch` follows the linked domain `dist/`
and restarts on it. Uses Node's built-in `--watch`, stable on Node 22+.)

> Just want to run one app without watching the domain? `pnpm start:raw` /
> `pnpm start:rekog` start it with Nest's own `--watch` (app code hot-reloads;
> domain edits won't show until you rebuild the domain).

Both expose **Streamable HTTP** at `POST/GET/DELETE /mcp`.

> `/mcp` is a JSON-RPC endpoint for MCP **clients**, not a web page — opening it
> in a browser sends a plain `GET` and the server rejects it (rekog answers
> `Method not allowed in stateless mode`; raw-sdk answers that there's no valid
> session). That's expected. Visit the app root (e.g. `http://localhost:3002/`)
> for a pointer, and use the smoke test below to exercise `/mcp` properly.

### Smoke-test without an MCP client

A handshake + `tools/list` + a real `tools/call`, all over curl:

```bash
./scripts/smoke.sh 3001    # raw-sdk
./scripts/smoke.sh 3002    # rekog
```

## Development & code quality

The repo is configured to the standards you'd expect in a production codebase:

- **Strict TypeScript** — `tsconfig.base.json` enables `strict` plus
  `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`,
  `noImplicitOverride`, `noFallthroughCasesInSwitch`, and
  `noUncheckedIndexedAccess`.
- **Type-aware ESLint** — `typescript-eslint`'s `strictTypeChecked` +
  `stylisticTypeChecked` rule sets (including `no-explicit-any` and the
  `no-unsafe-*` family). Nothing safety-related is switched off.
- **Prettier** — formatting is enforced via `eslint-plugin-prettier`, so a lint
  run also checks formatting.

```bash
pnpm build          # type-check + compile every package
pnpm lint           # ESLint (type-aware) across both apps, autofix on
pnpm format         # Prettier write across the repo
pnpm format:check   # Prettier check only (use in CI)
```

> No `*.tsbuildinfo` is committed — it's TypeScript's machine-local incremental
> build cache and is git-ignored. See the comment in [`.gitignore`](.gitignore).

## Connect it to Claude

You can drive these servers from Claude as a custom connector (remote, over a
tunnel) or as a local stdio server. Full step-by-step instructions:
[`docs/connect-to-claude.md`](docs/connect-to-claude.md).

The short version (remote connector):

```bash
pnpm start:rekog                                  # or start:raw
cloudflared tunnel --url http://localhost:3002    # gives you an https URL
# claude.ai → Settings → Connectors → Add custom connector
#   URL = https://<tunnel>/mcp   (authless)
```

A local stdio server (no network, no tunnel, Claude Desktop only) is also
available via `pnpm stdio:raw` — see the same doc.

## The seven tools (both servers, identical)

| Tool                  | Type      | Example prompt                         |
| --------------------- | --------- | -------------------------------------- |
| `list_products`       | read      | "What products do we sell?"            |
| `get_product`         | read      | "Tell me about p-003."                 |
| `search_products`     | read      | "Do we have anything for a desk?"      |
| `low_stock_products`  | read      | "What's running low on stock?"         |
| `list_orders`         | read      | "Show me Acme's orders."               |
| `revenue_by_category` | read      | "Which category makes the most money?" |
| `place_order`         | **write** | "Order 2 monitors for DemoCorp."       |

## Stateful vs stateless

Run the smoke test against both and watch the response headers:

- **raw-sdk is stateful** — `initialize` mints an `Mcp-Session-Id`; every later
  request must carry it. This is the full session lifecycle, implemented by hand
  in `mcp.controller.ts`.
- **rekog is stateless** (the `@rekog/mcp-nest` default, made explicit in
  `app.module.ts`) — each request stands alone, no session header.

Both are valid Streamable HTTP. The contrast is a good way to understand what a
"session" actually buys you. See [`docs/on-the-wire.md`](docs/on-the-wire.md) for
the full JSON-RPC exchange.

## Layout

```
packages/domain/          shared business logic + seed data
apps/raw-sdk/
  src/app.controller.ts   friendly landing route at /
  src/mcp/mcp.service.ts   builds the McpServer, registers 7 tools by hand
  src/mcp/mcp.controller.ts  Streamable HTTP session handling, mounted at /mcp
  src/main.stdio.ts        stdio entry point
apps/rekog/
  src/app.controller.ts   friendly landing route at /
  src/catalog.tools.ts     the same 7 tools as @Tool-decorated methods
  src/app.module.ts        McpModule.forRoot(...) — that's the whole wiring
docs/                      connect-to-claude, on-the-wire reference
scripts/smoke.sh           curl-based protocol smoke test
```
