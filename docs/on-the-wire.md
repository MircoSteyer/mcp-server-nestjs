# What's actually on the wire

MCP is [JSON-RPC 2.0](https://www.jsonrpc.org/specification) over a transport.
This repo uses **Streamable HTTP**: the client POSTs JSON-RPC to a single
endpoint (`/mcp`), and the server replies either with plain JSON or with an
`text/event-stream` (SSE) frame. Below is the full exchange the `./scripts/smoke.sh`
script performs, annotated.

> SSE framing note: the raw-sdk server wraps responses as
> `event: message\ndata: {…}`. The rekog server (stateless) returns plain JSON.
> Same JSON-RPC payload inside either way.

## 1. initialize — the handshake

**Client → Server** (`POST /mcp`, no session yet):

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-06-18",
    "capabilities": {},
    "clientInfo": { "name": "smoke.sh", "version": "1.0.0" }
  }
}
```

**Server → Client** — capability negotiation. The raw-sdk server also returns an
`Mcp-Session-Id` **response header**; the stateless rekog server does not:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2025-06-18",
    "capabilities": { "tools": { "listChanged": true } },
    "serverInfo": { "name": "catalog-raw-sdk", "version": "1.0.0" }
  }
}
```

## 2. notifications/initialized — client says "ready"

A notification (no `id`, no response). Stateful servers expect it before further
calls; it carries the session header back:

```json
{ "jsonrpc": "2.0", "method": "notifications/initialized" }
```

Server replies `202 Accepted` with an empty body.

## 3. tools/list — discovery

**Client → Server:**

```json
{ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }
```

**Server → Client** (one entry shown; the server returns all seven). Note the
`inputSchema` — it's JSON Schema **derived from the Zod schema** in code:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "tools": [
      {
        "name": "low_stock_products",
        "title": "Low stock products",
        "description": "Products at or below a stock threshold (default 5), lowest first.",
        "inputSchema": {
          "$schema": "http://json-schema.org/draft-07/schema#",
          "type": "object",
          "properties": {
            "threshold": { "type": "integer", "exclusiveMinimum": 0 }
          }
        },
        "annotations": { "readOnlyHint": true }
      }
    ]
  }
}
```

## 4. tools/call — invocation

**Client → Server:**

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": { "name": "low_stock_products", "arguments": { "threshold": 4 } }
}
```

**Server → Client** — the tool's return value as `content`. In this repo every
tool returns JSON-as-text so it's identical across both apps:

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "[ { \"id\": \"p-005\", \"name\": \"Ergonomic Chair\", \"stock\": 2 }, … ]"
      }
    ]
  }
}
```

An error from a tool (e.g. `place_order` with insufficient stock) comes back as a
**successful** JSON-RPC response whose result has `"isError": true` — the model
sees the error text and can react, rather than the call failing at the protocol
layer.

## Where each step lives in the code

| Wire step                                | raw-sdk                                  | rekog                         |
| ---------------------------------------- | ---------------------------------------- | ----------------------------- |
| accept POST/GET/DELETE, route by session | `src/mcp/mcp.controller.ts` (by hand)    | handled by `McpModule`        |
| `initialize` / capabilities              | `new McpServer(...)` in `mcp.service.ts` | `McpModule.forRoot(...)`      |
| `tools/list` schema                      | `registerTool(name, { inputSchema }, …)` | `@Tool({ parameters: z… })`   |
| `tools/call` dispatch                    | the `registerTool` handler               | the decorated method body     |
| the actual work                          | `CatalogService`                         | `CatalogService` (same class) |
