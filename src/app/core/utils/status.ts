import type { Product, ProductStatus } from '../models/product';
import type { OrderStatus } from '../models/order';

export type Tone = 'success' | 'warning' | 'error' | 'primary' | 'neutral' | 'info' | 'danger';

const PRODUCT_LABELS: Record<ProductStatus, string> = {
  ACTIVE: 'Available',
  INACTIVE: 'Unavailable',
  OUT_OF_STOCK: 'Out of stock',
  ARCHIVED: 'Archived',
};

const PRODUCT_TONES: Record<ProductStatus, Tone> = {
  ACTIVE: 'success',
  INACTIVE: 'neutral',
  OUT_OF_STOCK: 'warning',
  ARCHIVED: 'neutral',
};

const ORDER_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Pending payment',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
};

const ORDER_TONES: Record<OrderStatus, Tone> = {
  PENDING_PAYMENT: 'warning',
  CONFIRMED: 'success',
  CANCELLED: 'error',
};

export const productStatusLabel = (status: ProductStatus): string =>
  PRODUCT_LABELS[status] ?? status;
export const productStatusTone = (status: ProductStatus): Tone =>
  PRODUCT_TONES[status] ?? 'neutral';

type ProductAvailability = Pick<Product, 'status' | 'stock_quantity' | 'stock_unavailable'>;

const hasUnknownStock = (product: ProductAvailability): boolean =>
  product.stock_unavailable === true ||
  product.stock_quantity === null ||
  product.stock_quantity === undefined;

export const productAvailabilityLabel = (product: ProductAvailability): string => {
  if (hasUnknownStock(product)) return 'Stock unavailable';
  if (product.status === 'ACTIVE' && (product.stock_quantity ?? 0) <= 0) return 'Out of stock';
  return productStatusLabel(product.status);
};

export const productAvailabilityTone = (product: ProductAvailability): Tone => {
  if (hasUnknownStock(product)) return 'warning';
  if (product.status === 'ACTIVE' && (product.stock_quantity ?? 0) <= 0) return 'warning';
  return productStatusTone(product.status);
};

export const orderStatusLabel = (status: OrderStatus): string => ORDER_LABELS[status] ?? status;
export const orderStatusTone = (status: OrderStatus): Tone => ORDER_TONES[status] ?? 'neutral';

export const toneClass = (tone: Tone): string => {
  if (tone === 'neutral') return 'badge';
  if (tone === 'info') return 'badge badge-primary';
  if (tone === 'danger') return 'badge badge-error';
  if (tone === 'error') return 'badge badge-error';
  return `badge badge-${tone}`;
};
