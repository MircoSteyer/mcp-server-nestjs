export type ProductCategory = 'Electronics' | 'Office' | 'Kitchen' | 'Outdoor';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  /** Unit price in EUR. */
  price: number;
  /** Units currently in stock. */
  stock: number;
}

export type OrderStatus = 'pending' | 'shipped' | 'cancelled';

export interface Order {
  id: string;
  productId: string;
  quantity: number;
  customer: string;
  status: OrderStatus;
  /** ISO-8601 timestamp. */
  createdAt: string;
}

export interface PlaceOrderInput {
  productId: string;
  quantity: number;
  customer: string;
}

export interface CategoryRevenue {
  category: ProductCategory;
  /** Sum of price * quantity for all non-cancelled orders in this category. */
  revenue: number;
  orders: number;
}
