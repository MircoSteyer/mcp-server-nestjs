# Connecting this server to Claude

Two ways to drive these servers from Claude: a **remote custom connector** (over
a tunnel) or a **local stdio** server.

---

## Option A — Remote custom connector

Claude (claude.ai web, the desktop app) connects to **remote** MCP servers over
**Streamable HTTP / HTTPS**. Your Nest app is HTTP already; you just need a
public HTTPS URL in front of it. For local experimentation you can skip auth
entirely.

### Requirements

- A paid plan (**Pro, Max, Team, or Enterprise**) — custom connectors aren't on
  the free tier.
- A tunnel tool for the public HTTPS URL: [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
  (no account needed for quick tunnels) or [`ngrok`](https://ngrok.com).
- Some clients gate custom connectors behind a _Developer Mode_ / _Build your own
  connector_ toggle in Settings. The exact wording changes over time; check
  Settings → Connectors if you don't see the option.

### Steps

1. **Start a server.**

   ```bash
   pnpm start:rekog      # localhost:3002/mcp   (or start:raw → 3001)
   ```

2. **Expose it over HTTPS.**

   ```bash
   cloudflared tunnel --url http://localhost:3002
   ```

   Copy the `https://<random>.trycloudflare.com` URL it prints. Your MCP
   endpoint is that URL **+ `/mcp`**.

3. **Sanity-check the public URL** before wiring it into Claude — this catches
   tunnel/path mistakes early:

   ```bash
   ./scripts/smoke.sh    # local check; or curl the tunnel URL's /mcp directly
   curl -sS https://<random>.trycloudflare.com/mcp \
     -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
     -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'
   ```

   A JSON-RPC `result` with `serverInfo` means you're good.

4. **Add it in Claude.** Settings → **Connectors** → **Add custom connector**:
   - **Name:** Catalog (rekog) — or whatever
   - **URL:** `https://<random>.trycloudflare.com/mcp`
   - **Auth:** none / authless

   Save. Claude runs the `initialize` handshake and lists the tools.

5. **Try it.** In a chat, enable the connector and use the prompts from the
   README table, e.g. _"What's running low on stock, and order 3 of the lowest
   one for DemoCorp."_ That exercises a read tool **and** the `place_order`
   write tool in one turn.

### Notes

- Quick-tunnel URLs change every time you restart `cloudflared`. Re-add the
  connector (or update its URL) if you restart the tunnel.
- Authless means anyone with the URL can call your tools. That's fine for local
  experimentation on throwaway seed data; **never** for anything real. In
  production you'd put OAuth in front — `@rekog/mcp-nest` ships authz support, and
  the raw SDK leaves it to you.

---

## Option B — Local stdio (Claude Desktop only)

No network, no tunnel, no plan requirement. The trade-off: it only works in
**Claude Desktop** (not claude.ai).

This repo ships a stdio entry point for the raw-sdk app
(`apps/raw-sdk/src/main.stdio.ts`). Build once, then point Claude Desktop at the
compiled file.

```bash
pnpm build      # builds the domain AND both apps → dist/
```

Edit `claude_desktop_config.json` (Claude Desktop → Settings → Developer → Edit
Config). The most reliable form is `node` against the built file with an
absolute path:

```jsonc
{
  "mcpServers": {
    "catalog": {
      "command": "node",
      "args": [
        "/ABSOLUTE/PATH/TO/mcp-server-presentation/apps/raw-sdk/dist/main.stdio.js",
      ],
    },
  },
}
```

> Why `node` + the built `dist` file rather than a ts-node script: under
> `nodenext` the source uses `.js`-suffixed relative imports, which ts-node's
> CommonJS loader won't remap back to `.ts` at runtime. Running the compiled
> output sidesteps that entirely — and it's what you'd ship anyway. Equivalent
> shortcut: `pnpm --dir /ABS/PATH stdio:raw` (also runs the built file).

Restart Claude Desktop. The tools appear under the connector/tools menu. Because
stdout is the protocol channel, the stdio entry disables Nest logging — don't
add `console.log` to that path.

To also expose stdio from the **rekog** app, add `McpTransportType.STDIO` to the
`transport` array in `apps/rekog/src/app.module.ts` and give it its own stdio
bootstrap (rekog documents a `StdioService`-based entry).
