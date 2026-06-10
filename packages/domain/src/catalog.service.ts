import { SEED_ORDERS, SEED_PRODUCTS } from './seed.js';
import type {
  CategoryRevenue,
  Order,
  PlaceOrderInput,
  Product,
  ProductCategory,
} from './types.js';

/**
 * The entire business logic, with zero knowledge of MCP, HTTP, or NestJS. Both
 * servers in this workspace are thin adapters over THIS class — that's the core
 * idea: MCP is a transport over business logic you already have.
 *
 * State is an in-memory array seeded at construction. No database, on purpose.
 * Swap the constructor body for a repository call and nothing else changes.
 */
export class CatalogService {
  private readonly products: Product[];
  private readonly orders: Order[];
  private orderSeq = 200;

  constructor(
    products: Product[] = SEED_PRODUCTS,
    orders: Order[] = SEED_ORDERS,
  ) {
    // Clone so each instance owns its own mutable state.
    this.products = products.map((p) => ({ ...p }));
    this.orders = orders.map((o) => ({ ...o }));
  }

  listProducts(filter?: { category?: ProductCategory }): Product[] {
    if (!filter?.category) return [...this.products];
    return this.products.filter((p) => p.category === filter.category);
  }

  getProduct(id: string): Product | undefined {
    return this.products.find((p) => p.id === id);
  }

  /** Case-insensitive substring match over name and category. */
  searchProducts(query: string): Product[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return this.products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }

  lowStockProducts(threshold = 5): Product[] {
    return this.products
      .filter((p) => p.stock <= threshold)
      .sort((a, b) => a.stock - b.stock);
  }

  listOrders(filter?: {
    status?: Order['status'];
    customer?: string;
  }): Order[] {
    return this.orders.filter((o) => {
      if (filter?.status && o.status !== filter.status) return false;
      if (
        filter?.customer &&
        o.customer.toLowerCase() !== filter.customer.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }

  /**
   * Places an order and decrements stock. Throws on validation failure so the
   * adapter layer can translate the error into the right protocol response.
   */
  placeOrder(input: PlaceOrderInput): Order {
    if (input.quantity <= 0) {
      throw new Error('quantity must be greater than 0');
    }
    const product = this.getProduct(input.productId);
    if (!product) {
      throw new Error(`unknown product: ${input.productId}`);
    }
    if (product.stock < input.quantity) {
      throw new Error(
        `insufficient stock for ${product.name}: requested ${input.quantity}, available ${product.stock}`,
      );
    }
    product.stock -= input.quantity;
    const order: Order = {
      id: `o-${this.orderSeq++}`,
      productId: input.productId,
      quantity: input.quantity,
      customer: input.customer,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.orders.push(order);
    return order;
  }

  /** Aggregate: revenue per category across all non-cancelled orders. */
  revenueByCategory(): CategoryRevenue[] {
    const byCategory = new Map<ProductCategory, CategoryRevenue>();
    for (const order of this.orders) {
      if (order.status === 'cancelled') continue;
      const product = this.getProduct(order.productId);
      if (!product) continue;
      const entry = byCategory.get(product.category) ?? {
        category: product.category,
        revenue: 0,
        orders: 0,
      };
      entry.revenue += product.price * order.quantity;
      entry.orders += 1;
      byCategory.set(product.category, entry);
    }
    return [...byCategory.values()].sort((a, b) => b.revenue - a.revenue);
  }
}
