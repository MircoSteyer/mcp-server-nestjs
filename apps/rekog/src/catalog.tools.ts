import { Injectable } from '@nestjs/common';
import { Tool } from '@rekog/mcp-nest';
import { CatalogService } from '@nestjs-mcp/domain';
import { z } from 'zod';

const CATEGORY = z.enum(['Electronics', 'Office', 'Kitchen', 'Outdoor']);

/** Same JSON-text envelope the raw-sdk app uses, so both servers behave identically. */
function json(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  };
}

/**
 * The same seven tools as apps/raw-sdk, but declarative. Each method is an MCP
 * tool; @rekog/mcp-nest auto-discovers them at bootstrap, derives the JSON
 * schema from the Zod `parameters`, validates input, and handles all of the
 * Streamable HTTP session plumbing that mcp.controller.ts does by hand.
 *
 * Compare this file to apps/raw-sdk/src/mcp/* — same behaviour, far less wiring.
 */
@Injectable()
export class CatalogTools {
  constructor(private readonly catalog: CatalogService) {}

  @Tool({
    name: 'list_products',
    description: 'List all products, optionally filtered by category.',
    parameters: z.object({ category: CATEGORY.optional() }),
    annotations: { readOnlyHint: true },
  })
  listProducts({ category }: { category?: z.infer<typeof CATEGORY> }) {
    return json(this.catalog.listProducts({ category }));
  }

  @Tool({
    name: 'get_product',
    description: 'Fetch a single product by its id (e.g. "p-001").',
    parameters: z.object({ id: z.string().describe('Product id, e.g. p-001') }),
    annotations: { readOnlyHint: true },
  })
  getProduct({ id }: { id: string }) {
    const product = this.catalog.getProduct(id);
    return product
      ? json(product)
      : {
          content: [
            { type: 'text' as const, text: `Error: unknown product: ${id}` },
          ],
          isError: true,
        };
  }

  @Tool({
    name: 'search_products',
    description: 'Case-insensitive search over product name and category.',
    parameters: z.object({ query: z.string().min(1).describe('Search term') }),
    annotations: { readOnlyHint: true },
  })
  searchProducts({ query }: { query: string }) {
    return json(this.catalog.searchProducts(query));
  }

  @Tool({
    name: 'low_stock_products',
    description:
      'Products at or below a stock threshold (default 5), lowest first.',
    parameters: z.object({ threshold: z.number().int().positive().optional() }),
    annotations: { readOnlyHint: true },
  })
  lowStockProducts({ threshold }: { threshold?: number }) {
    return json(this.catalog.lowStockProducts(threshold));
  }

  @Tool({
    name: 'list_orders',
    description: 'List orders, optionally filtered by status and/or customer.',
    parameters: z.object({
      status: z.enum(['pending', 'shipped', 'cancelled']).optional(),
      customer: z.string().optional(),
    }),
    annotations: { readOnlyHint: true },
  })
  listOrders({
    status,
    customer,
  }: {
    status?: 'pending' | 'shipped' | 'cancelled';
    customer?: string;
  }) {
    return json(this.catalog.listOrders({ status, customer }));
  }

  @Tool({
    name: 'revenue_by_category',
    description:
      'Total revenue and order count per category (excludes cancelled orders).',
    parameters: z.object({}),
    annotations: { readOnlyHint: true },
  })
  revenueByCategory() {
    return json(this.catalog.revenueByCategory());
  }

  @Tool({
    name: 'place_order',
    description:
      'Place an order for a product. Decrements stock. This is a WRITE tool.',
    parameters: z.object({
      productId: z.string().describe('Product id, e.g. p-003'),
      quantity: z.number().int().positive(),
      customer: z.string().describe('Customer name'),
    }),
    annotations: { readOnlyHint: false },
  })
  placeOrder(input: { productId: string; quantity: number; customer: string }) {
    try {
      return json(this.catalog.placeOrder(input));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: 'text' as const, text: `Error: ${message}` }],
        isError: true,
      };
    }
  }
}
