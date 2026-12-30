import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '../../../core/config/app-config';
import type { Product } from '../../../core/models/product';
import { AuthStore } from '../../../core/services/auth-store';
import { CartStore } from '../../../core/services/cart-store';
import { NotificationService } from '../../../core/services/notification.service';
import { ProductCard } from './product-card';

describe('ProductCard stock state', () => {
  const product: Product = {
    id: 'product-1',
    name: 'Quantum Drive',
    slug: 'quantum-drive',
    description: 'Fast storage',
    price: 100,
    sku: 'QD-1',
    stock_quantity: 5,
    status: 'ACTIVE',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  };

  const auth = { isAuthenticated: () => false };
  const cart = {
    hydrate: vi.fn(),
    cart: () => null,
    addGuest: vi.fn(),
  };
  const notify = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
  };

  const create = (overrides: Partial<Product> = {}) => {
    const fixture = TestBed.createComponent(ProductCard);
    fixture.componentRef.setInput('product', { ...product, ...overrides });
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [ProductCard],
      providers: [
        provideRouter([]),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        { provide: AuthStore, useValue: auth },
        { provide: CartStore, useValue: cart },
        { provide: NotificationService, useValue: notify },
      ],
    });
  });

  it('shows in stock when available stock is positive', () => {
    const fixture = create({ stock_quantity: 3 });
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.availability')?.textContent).toContain('In stock');
    expect(element.querySelector('.status-wrap .badge')?.textContent).toContain('Available');
    expect(
      (element.querySelector('.add') as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it('shows out of stock when available stock is zero', () => {
    const fixture = create({ stock_quantity: 0 });
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.availability')?.textContent).toContain(
      'Out of stock',
    );
    expect(element.querySelector('.status-wrap .badge')?.textContent).toContain(
      'Out of stock',
    );
    expect(element.querySelector('.status-wrap .badge')?.textContent).not.toContain(
      'Available',
    );
    expect(
      (element.querySelector('.add') as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('shows unavailable stock when inventory lookup failed', () => {
    const fixture = create({
      stock_quantity: 0,
      stock_unavailable: true,
    });
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.availability')?.textContent).toContain(
      'Stock unavailable',
    );
    expect(element.querySelector('.status-wrap .badge')?.textContent).toContain(
      'Stock unavailable',
    );
    expect(
      (element.querySelector('.add') as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('shows stock unavailable instead of out of stock when stock is missing', () => {
    const fixture = create({ stock_quantity: undefined });
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.availability')?.textContent).toContain(
      'Stock unavailable',
    );
    expect(element.querySelector('.status-wrap .badge')?.textContent).toContain(
      'Stock unavailable',
    );
    expect(
      (element.querySelector('.add') as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
