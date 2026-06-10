import { Injectable } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { CatalogService } from '@nestjs-mcp/domain';
import { z } from 'zod';

const CATEGORY = z.enum(['Electronics', 'Office', 'Kitchen', 'Outdoor']);

/** Helper: every tool here returns its payload as pretty JSON text content. */
function json(data: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

function error(message: string): CallToolResult {
  return {
    content: [{ type: 'text', text: `Error: ${message}` }],
    isError: true,
  };
}

/**
 * Builds a fully-wired MCP server for the catalog domain using the reference
 * SDK directly. Note there are NO decorators and NO auto-discovery here — every
 * tool is registered by hand. That verbosity is the point of this app: it's
 * exactly the boilerplate that @rekog/mcp-nest removes in apps/rekog.
 */
@Injectable()
export class McpService {
  constructor(private readonly catalog: CatalogService) {}

  createServer(): McpServer {
    const server = new McpServer({
      name: 'catalog-raw-sdk',
      version: '1.0.0',
    });

    server.registerTool(
      'list_products',
      {
        title: 'List products',
        description: 'List all products, optionally filtered by category.',
        inputSchema: { category: CATEGORY.optional() },
        annotations: { readOnlyHint: true },
      },
      async ({ category }) =>
        json(
          this.catalog.listProducts({
            category: category,
          }),
        ),
    );

    server.registerTool(
      'get_product',
      {
        title: 'Get product',
        description: 'Fetch a single product by its id (e.g. "p-001").',
        inputSchema: { id: z.string().describe('Product id, e.g. p-001') },
        annotations: { readOnlyHint: true },
      },
      async ({ id }) => {
        const product = this.catalog.getProduct(id);
        return product ? json(product) : error(`unknown product: ${id}`);
      },
    );

    server.registerTool(
      'search_products',
      {
        title: 'Search products',
        description: 'Case-insensitive search over product name and category.',
        inputSchema: { query: z.string().min(1).describe('Search term') },
        annotations: { readOnlyHint: true },
      },
      async ({ query }) => json(this.catalog.searchProducts(query)),
    );

    server.registerTool(
      'low_stock_products',
      {
        title: 'Low stock products',
        description:
          'Products at or below a stock threshold (default 5), lowest first.',
        inputSchema: { threshold: z.number().int().positive().optional() },
        annotations: { readOnlyHint: true },
      },
      async ({ threshold }) => json(this.catalog.lowStockProducts(threshold)),
    );

    server.registerTool(
      'list_orders',
      {
        title: 'List orders',
        description:
          'List orders, optionally filtered by status and/or customer.',
        inputSchema: {
          status: z.enum(['pending', 'shipped', 'cancelled']).optional(),
          customer: z.string().optional(),
        },
        annotations: { readOnlyHint: true },
      },
      async ({ status, customer }) =>
        json(this.catalog.listOrders({ status, customer })),
    );

    server.registerTool(
      'revenue_by_category',
      {
        title: 'Revenue by category',
        description:
          'Total revenue and order count per category (excludes cancelled orders).',
        annotations: { readOnlyHint: true },
      },
      async () => json(this.catalog.revenueByCategory()),
    );

    server.registerTool(
      'place_order',
      {
        title: 'Place order',
        description:
          'Place an order for a product. Decrements stock. This is a WRITE tool.',
        inputSchema: {
          productId: z.string().describe('Product id, e.g. p-003'),
          quantity: z.number().int().positive(),
          customer: z.string().describe('Customer name'),
        },
        annotations: { readOnlyHint: false },
      },
      async ({ productId, quantity, customer }) => {
        try {
          return json(
            this.catalog.placeOrder({ productId, quantity, customer }),
          );
        } catch (err) {
          return error(err instanceof Error ? err.message : String(err));
        }
      },
    );

    return server;
  }
}
