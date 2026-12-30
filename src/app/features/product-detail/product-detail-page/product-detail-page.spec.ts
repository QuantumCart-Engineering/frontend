import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { API_BASE_URL } from '../../../core/config/app-config';
import { CatalogApi } from '../../../core/api/catalog-api';
import { RecommendationApi } from '../../../core/api/recommendation-api';
import type { ProductWithCategories } from '../../../core/models/product';
import { AuthStore } from '../../../core/services/auth-store';
import { CartStore } from '../../../core/services/cart-store';
import { NotificationService } from '../../../core/services/notification.service';
import { ProductDetailPage } from './product-detail-page';

const product: ProductWithCategories = {
  id: 'product-1',
  name: 'Quantum Drive',
  slug: 'quantum-drive',
  description: '<p><strong>Bold</strong> detail</p><script>alert(1)</script>',
  price: 100,
  sku: 'QD-1',
  stock_quantity: 5,
  status: 'ACTIVE',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  categoryIds: [],
  images: [],
};

const makeFixture = async (overrides: Partial<ProductWithCategories> = {}) => {
  const catalog = {
    getProduct: vi.fn().mockReturnValue(of({ ...product, ...overrides })),
  };

  TestBed.configureTestingModule({
    imports: [ProductDetailPage],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'product-1' } } } },
      { provide: API_BASE_URL, useValue: 'http://api.test' },
      { provide: CatalogApi, useValue: catalog },
      {
        provide: RecommendationApi,
        useValue: {
          getSimilar: () => of({ items: [] }),
          getFrequentlyBoughtTogether: () => of({ items: [] }),
          trackView: () => of(void 0),
        },
      },
      { provide: AuthStore, useValue: { isAuthenticated: () => false } },
      { provide: CartStore, useValue: { hydrate: vi.fn(), cart: () => null, addGuest: vi.fn() } },
      { provide: NotificationService, useValue: { showSuccess: vi.fn(), showError: vi.fn() } },
    ],
  });

  const fixture = TestBed.createComponent(ProductDetailPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();

  const description = fixture.nativeElement.querySelector('.rich-description') as HTMLElement;
  return { fixture, description };
};

const setOverflowMetrics = (
  element: HTMLElement,
  collapsedHeight: number,
  contentHeight: number,
) => {
  element.style.lineHeight = '20px';
  element.style.setProperty('--desc-lines', '5');
  Object.defineProperty(element, 'scrollHeight', {
    configurable: true,
    get: () => contentHeight,
  });
  Object.defineProperty(element, 'clientHeight', {
    configurable: true,
    get: () => (element.classList.contains('collapsed') ? collapsedHeight : contentHeight),
  });
};

describe('ProductDetailPage description', () => {
  it('renders saved rich text after sanitizing unsafe markup', async () => {
    const { description } = await makeFixture();

    expect(description.querySelector('strong')?.textContent).toBe('Bold');
    expect(description.querySelector('script')).toBeNull();
    expect(description.textContent).not.toContain('alert(1)');
  });

  it('does not show Read more for a short description', async () => {
    const { fixture, description } = await makeFixture();
    setOverflowMetrics(description, 100, 100);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.read-more-btn')).toBeNull();
  });

  it('detects overflow on the initial render', async () => {
    const prototype = HTMLElement.prototype;
    const scrollHeight = Object.getOwnPropertyDescriptor(prototype, 'scrollHeight');
    const clientHeight = Object.getOwnPropertyDescriptor(prototype, 'clientHeight');
    Object.defineProperty(prototype, 'scrollHeight', {
      configurable: true,
      get() {
        return this.classList?.contains('rich-description') ? 300 : 0;
      },
    });
    Object.defineProperty(prototype, 'clientHeight', {
      configurable: true,
      get() {
        return this.classList?.contains('rich-description') ? 100 : 0;
      },
    });

    try {
      const { fixture } = await makeFixture();
      expect(fixture.nativeElement.querySelector('.read-more-btn')).not.toBeNull();
    } finally {
      if (scrollHeight) Object.defineProperty(prototype, 'scrollHeight', scrollHeight);
      if (clientHeight) Object.defineProperty(prototype, 'clientHeight', clientHeight);
    }
  });

  it('shows Read more only when collapsed content overflows and toggles to Read less', async () => {
    const { fixture, description } = await makeFixture();
    setOverflowMetrics(description, 100, 300);
    (fixture.componentInstance as any).checkDescriptionOverflow();
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('.read-more-btn') as HTMLButtonElement;
    expect(button?.textContent).toContain('Read more');

    button.click();
    fixture.detectChanges();

    expect(description.classList.contains('collapsed')).toBe(false);
    expect(
      (fixture.nativeElement.querySelector('.read-more-btn') as HTMLButtonElement).textContent,
    ).toContain('Read less');
  });

  it('shows out of stock instead of available when stock is zero', async () => {
    const { fixture } = await makeFixture({ stock_quantity: 0 });

    const element = fixture.nativeElement as HTMLElement;
    const badge = element.querySelector('.meta .badge');
    expect(badge?.textContent).toContain('Out of stock');
    expect(element.querySelector('.stock')?.textContent).toContain('Currently out of stock');
    expect(
      (element.querySelector('.actions button') as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
