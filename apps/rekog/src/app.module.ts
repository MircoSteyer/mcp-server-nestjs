import { Module } from '@nestjs/common';
import { McpModule, McpTransportType } from '@rekog/mcp-nest';
import { AppController } from './app.controller.js';
import { catalogProvider } from './catalog.provider.js';
import { CatalogTools } from './catalog.tools.js';

@Module({
  imports: [
    McpModule.forRoot({
      name: 'catalog-rekog',
      version: '1.0.0',
      // Streamable HTTP only (mounted at /mcp). Add McpTransportType.STDIO here
      // to also expose a stdio transport (see apps/raw-sdk for a stdio entry).
      transport: [McpTransportType.STREAMABLE_HTTP],
      // Stateless mode (the @rekog/mcp-nest default, made explicit): each POST
      // to /mcp stands alone, no session id, no server->client SSE stream. This
      // is why GET /mcp returns "Method not allowed in stateless mode" — GET is
      // only meaningful for the SSE stream a stateful session opens. Compare the
      // hand-rolled session lifecycle in apps/raw-sdk/src/mcp/mcp.controller.ts.
      streamableHttp: { statelessMode: true },
    }),
  ],
  controllers: [AppController],
  providers: [catalogProvider, CatalogTools],
})
export class AppModule {}
