import type { Order, Product } from './types.js';

/**
 * Seed data. Deliberately small so the whole dataset is easy to read and a
 * human can sanity-check what the tools return.
 */
export const SEED_PRODUCTS: Product[] = [
  {
    id: 'p-001',
    name: 'Mechanical Keyboard',
    category: 'Electronics',
    price: 89.0,
    stock: 12,
  },
  {
    id: 'p-002',
    name: 'USB-C Hub',
    category: 'Electronics',
    price: 45.5,
    stock: 3,
  },
  {
    id: 'p-003',
    name: '4K Monitor',
    category: 'Electronics',
    price: 329.0,
    stock: 7,
  },
  {
    id: 'p-004',
    name: 'Standing Desk',
    category: 'Office',
    price: 459.0,
    stock: 4,
  },
  {
    id: 'p-005',
    name: 'Ergonomic Chair',
    category: 'Office',
    price: 299.0,
    stock: 2,
  },
  {
    id: 'p-006',
    name: 'Desk Lamp',
    category: 'Office',
    price: 39.9,
    stock: 25,
  },
  {
    id: 'p-007',
    name: 'Espresso Machine',
    category: 'Kitchen',
    price: 199.0,
    stock: 6,
  },
  {
    id: 'p-008',
    name: 'Insulated Bottle',
    category: 'Outdoor',
    price: 24.0,
    stock: 40,
  },
];

export const SEED_ORDERS: Order[] = [
  {
    id: 'o-100',
    productId: 'p-001',
    quantity: 2,
    customer: 'Acme GmbH',
    status: 'shipped',
    createdAt: '2026-05-02T09:15:00.000Z',
  },
  {
    id: 'o-101',
    productId: 'p-003',
    quantity: 1,
    customer: 'Globex',
    status: 'shipped',
    createdAt: '2026-05-11T14:02:00.000Z',
  },
  {
    id: 'o-102',
    productId: 'p-005',
    quantity: 4,
    customer: 'Initech',
    status: 'pending',
    createdAt: '2026-05-20T08:40:00.000Z',
  },
  {
    id: 'o-103',
    productId: 'p-007',
    quantity: 1,
    customer: 'Acme GmbH',
    status: 'shipped',
    createdAt: '2026-05-28T11:30:00.000Z',
  },
  {
    id: 'o-104',
    productId: 'p-002',
    quantity: 5,
    customer: 'Umbrella',
    status: 'cancelled',
    createdAt: '2026-06-01T16:05:00.000Z',
  },
];
