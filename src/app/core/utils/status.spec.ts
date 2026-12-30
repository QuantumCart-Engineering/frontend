import {
  orderStatusLabel,
  orderStatusTone,
  productAvailabilityLabel,
  productAvailabilityTone,
  productStatusLabel,
  productStatusTone,
  toneClass,
} from './status';

describe('status utils', () => {
  it('maps product statuses to human labels', () => {
    expect(productStatusLabel('ACTIVE')).toBe('Available');
    expect(productStatusLabel('INACTIVE')).toBe('Unavailable');
    expect(productStatusLabel('OUT_OF_STOCK')).toBe('Out of stock');
    expect(productStatusLabel('ARCHIVED')).toBe('Archived');
  });

  it('maps order statuses to human labels', () => {
    expect(orderStatusLabel('PENDING_PAYMENT')).toBe('Pending payment');
    expect(orderStatusLabel('CONFIRMED')).toBe('Confirmed');
    expect(orderStatusLabel('CANCELLED')).toBe('Cancelled');
  });

  it('assigns tones to statuses', () => {
    expect(productStatusTone('ACTIVE')).toBe('success');
    expect(productStatusTone('OUT_OF_STOCK')).toBe('warning');
    expect(orderStatusTone('CANCELLED')).toBe('error');
    expect(orderStatusTone('CONFIRMED')).toBe('success');
  });

  it('builds badge classes, collapsing neutral to the base badge', () => {
    expect(toneClass('neutral')).toBe('badge');
    expect(toneClass('success')).toBe('badge badge-success');
    expect(toneClass('error')).toBe('badge badge-error');
  });

  it('derives storefront availability from live stock, not status alone', () => {
    const base = { status: 'ACTIVE' as const, stock_quantity: 5 };

    expect(productAvailabilityLabel(base)).toBe('Available');
    expect(productAvailabilityTone(base)).toBe('success');
    expect(productAvailabilityLabel({ ...base, stock_quantity: 0 })).toBe('Out of stock');
    expect(productAvailabilityTone({ ...base, stock_quantity: 0 })).toBe('warning');
    expect(
      productAvailabilityLabel({ ...base, stock_quantity: 0, stock_unavailable: true }),
    ).toBe('Stock unavailable');
    expect(
      productAvailabilityLabel({ ...base, stock_quantity: null }),
    ).toBe('Stock unavailable');
    expect(
      productAvailabilityTone({ ...base, stock_quantity: undefined }),
    ).toBe('warning');
    expect(
      productAvailabilityLabel({ ...base, stock_quantity: undefined }),
    ).toBe('Stock unavailable');
  });
});
