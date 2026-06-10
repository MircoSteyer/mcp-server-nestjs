import { randomUUID } from 'node:crypto';
import { All, Controller, Logger, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { McpService } from './mcp.service.js';

/**
 * Hand-rolled Streamable HTTP endpoint for MCP, mounted at POST/GET/DELETE /mcp.
 *
 * This is the plumbing that a library would hide. The MCP lifecycle works like
 * this over Streamable HTTP:
 *
 *   1. Client POSTs an `initialize` request with NO session id.
 *      -> we create a transport + server, which mints a session id and returns
 *         it in the `Mcp-Session-Id` response header.
 *   2. Every subsequent request carries that id in the `Mcp-Session-Id` header.
 *      -> we route it to the existing transport for that session.
 *   3. GET opens the server->client SSE stream (notifications); DELETE ends the
 *      session.
 *
 * We keep one transport (and therefore one McpServer) per session in memory.
 */
@Controller('mcp')
export class McpController {
  private readonly logger = new Logger(McpController.name);
  private readonly transports = new Map<
    string,
    StreamableHTTPServerTransport
  >();

  constructor(private readonly mcp: McpService) {}

  // A single handler for POST (requests), GET (SSE stream) and DELETE (teardown).
  @All()
  async handle(@Req() req: Request, @Res() res: Response): Promise<void> {
    const sessionId = req.headers['mcp-session-id'] as string | undefined;

    if (sessionId) {
      const existing = this.transports.get(sessionId);
      if (!existing) {
        res.status(404).json(this.rpcError(-32001, 'Unknown session'));
        return;
      }
      // GET/DELETE/follow-up POST all flow through the existing transport.
      await existing.handleRequest(req, res, req.body);
      return;
    }

    // No session id: the only thing we accept is a fresh `initialize` POST.
    if (req.method === 'POST' && isInitializeRequest(req.body)) {
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          this.logger.log(`session initialized: ${id}`);
          this.transports.set(id, transport);
        },
      });

      transport.onclose = () => {
        if (transport.sessionId) {
          this.logger.log(`session closed: ${transport.sessionId}`);
          this.transports.delete(transport.sessionId);
        }
      };

      // Fresh McpServer per session, wired to the shared domain service.
      const server = this.mcp.createServer();
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      return;
    }

    res
      .status(400)
      .json(
        this.rpcError(
          -32000,
          'Bad Request: no valid session id and not an initialize request',
        ),
      );
  }

  private rpcError(code: number, message: string) {
    return { jsonrpc: '2.0', error: { code, message }, id: null };
  }
}
