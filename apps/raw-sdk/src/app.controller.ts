import { Controller, Get } from '@nestjs/common';

/**
 * A friendly landing route at `/`.
 *
 * `/mcp` is a JSON-RPC endpoint for MCP clients, not a web page — opening it in
 * a browser issues a plain GET and the server (correctly) rejects it. This route
 * gives anyone who opens the app in a browser a clear pointer instead.
 */
@Controller()
export class AppController {
  @Get()
  info() {
    return {
      name: 'catalog-raw-sdk',
      description:
        'An MCP server built on NestJS with @modelcontextprotocol/sdk directly.',
      mcpEndpoint: '/mcp',
      note: 'POST JSON-RPC to /mcp with an MCP client. A browser GET will not work; run ./scripts/smoke.sh to exercise it from the shell.',
    };
  }
}
