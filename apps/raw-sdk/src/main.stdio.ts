import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { AppModule } from './app.module.js';
import { McpService } from './mcp/mcp.service.js';

/**
 * STDIO entry point — an alternative transport to Streamable HTTP.
 *
 * Same domain, same tools, no HTTP and no tunnel. We boot the Nest DI container
 * WITHOUT an HTTP listener (createApplicationContext), pull McpService out of
 * it, and connect a single server to stdin/stdout. Point Claude Desktop's
 * config at `pnpm stdio:raw` and you have a working local MCP server.
 *
 * IMPORTANT: stdout is the protocol channel here, so never console.log — it
 * would corrupt the JSON-RPC stream. Logging is disabled below.
 */
async function bootstrap() {
  const appContext = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
  });
  const mcp = appContext.get(McpService);
  const server = mcp.createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

void bootstrap();
