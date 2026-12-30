import { Component, DestroyRef, ElementRef, computed, effect, inject, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, firstValueFrom, of } from 'rxjs';
import { CatalogApi } from '../../../core/api/catalog-api';
import { RecommendationApi } from '../../../core/api/recommendation-api';
import {
  ProductImage as ProductImageRecord,
  ProductWithCategories,
} from '../../../core/models/product';
import { AuthStore } from '../../../core/services/auth-store';
import { CartStore } from '../../../core/services/cart-store';
import { NotificationService } from '../../../core/services/notification.service';
import { formatCurrency } from '../../../core/utils/money';
import {
  primaryProductImageUrl,
  productImageAlt,
  resolveProductImageUrl,
  sortProductImages,
} from '../../../core/utils/product-image';
import {
  productAvailabilityLabel,
  productAvailabilityTone,
  toneClass,
} from '../../../core/utils/status';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { API_BASE_URL } from '../../../core/config/app-config';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { ProductImage } from '../../../shared/components/product-image/product-image';
import { SafeRichTextPipe } from '../../../shared/pipes/safe-rich-text.pipe';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-product-detail-page',
  standalone: true,
  imports: [RouterLink, Skeleton, ErrorState, ProductImage, SafeRichTextPipe, ProductCard],
  template: `
    <main class="page">
      <div class="container">
        <a class="back" routerLink="/products">← Back to products</a>

        @if (loading()) {
          <div class="detail-grid" aria-busy="true">
            <app-skeleton height="440px"></app-skeleton>
            <div class="info">
              <app-skeleton height="34px"></app-skeleton>
              <app-skeleton height="18px"></app-skeleton>
              <app-skeleton height="18px"></app-skeleton>
              <app-skeleton height="52px"></app-skeleton>
            </div>
          </div>
        } @else if (notFound()) {
          <app-error-state
            title="Product not found"
            subtitle="This product may have been removed or is no longer available."
            [showRetry]="false"
          ></app-error-state>
        } @else if (error() || !product()) {
          <app-error-state
            title="Couldn’t load this product"
            subtitle="Please check your connection and try again."
            (retry)="load()"
          ></app-error-state>
        } @else {
          <div class="detail-grid fade-in">
            <div class="product-gallery">
              <div
                class="main-image-container"
                (touchstart)="onImageSwipeStart($event)"
                (touchend)="onImageSwipeEnd($event)"
              >
                <app-product-image
                  [url]="currentImageUrl()"
                  [alt]="currentImageAlt()"
                  [name]="product()!.name"
                  [seed]="product()!.sku || product()!.id"
                  [eager]="true"
                />
                @if (images().length > 1) {
                  <button
                    class="nav prev"
                    type="button"
                    aria-label="Previous image"
                    (click)="prevImage()"
                  >
                    ‹
                  </button>
                  <button
                    class="nav next"
                    type="button"
                    aria-label="Next image"
                    (click)="nextImage()"
                  >
                    ›
                  </button>
                  <span class="counter">{{ activeImageIndex() + 1 }} / {{ images().length }}</span>
                }
              </div>

              @if (images().length > 1) {
                <div class="thumbnail-strip">
                  @for (img of images(); track img.id; let i = $index) {
                    <button
                      class="thumb"
                      type="button"
                      [class.active]="i === activeImageIndex()"
                      (click)="goToImage(i)"
                      [attr.aria-label]="'View image ' + (i + 1)"
                      [attr.aria-current]="i === activeImageIndex() ? 'true' : null"
                    >
                      <app-product-image
                        [url]="thumbnailUrl(img.url)"
                        [alt]="imageAlt(img, i)"
                        [name]="product()!.name"
                        [seed]="product()!.sku || product()!.id"
                      />
                    </button>
                  }
                </div>
              }
            </div>

            <div class="info">
              <div class="meta">
                <span class="tag">SKU: {{ product()!.sku }}</span>
                <span [class]="statusClass()">{{ statusLabel() }}</span>
              </div>

              <h1 class="title">{{ product()!.name }}</h1>

              <div class="description-block">
                <div
                  #desc
                  class="description rich-description"
                  [class.collapsed]="!descriptionExpanded()"
                  [innerHTML]="(product()!.description || 'No description has been provided for this product.') | safeRichText"
                ></div>
                @if (descriptionOverflows()) {
                  <button class="read-more-btn" type="button" (click)="toggleDescription()">
                    {{ descriptionExpanded() ? 'Read less' : 'Read more' }}
                  </button>
                }
              </div>

              <p class="price">{{ price() }}</p>

              <p class="stock" [class.out]="!inStock()">
                @if (stockUnavailable()) {
                  Stock information is currently unavailable
                } @else if (inStock()) {
                  In stock — {{ product()!.stock_quantity }} available
                } @else {
                  Currently out of stock
                }
              </p>

              <div class="purchase">
                <label class="field-label" for="qty">Quantity</label>
                <input
                  id="qty"
                  class="input qty"
                  type="number"
                  min="1"
                  [max]="maxQty()"
                  [value]="quantity()"
                  [disabled]="!inStock()"
                  (input)="onQty($event)"
                />
              </div>

              <div class="actions">
                <button
                  class="btn btn-inline"
                  type="button"
                  [disabled]="adding() || !inStock()"
                  (click)="addToCart()"
                >
                  {{ adding() ? 'Adding…' : 'Add to cart' }}
                </button>
                <button
                  class="btn ghost btn-inline"
                  type="button"
                  [disabled]="!inStock()"
                  (click)="buyNow()"
                >
                  Buy now
                </button>
              </div>

              <section class="specs">
                <h2 class="specs-title">Specifications</h2>
                <dl>
                  <div>
                    <dt>SKU</dt>
                    <dd>{{ product()!.sku }}</dd>
                  </div>
                  <div>
                    <dt>Availability</dt>
                    <dd>
                      @if (stockUnavailable()) {
                        Unavailable
                      } @else {
                        {{ inStock() ? product()!.stock_quantity + ' units' : 'Out of stock' }}
                      }
                    </dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{{ statusLabel() }}</dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>

          @if (recoLoading()) {
            <section class="reco-section" aria-busy="true">
              <h2 class="reco-title">You might also like</h2>
              <div class="reco-grid">
                <app-skeleton height="360px"></app-skeleton>
                <app-skeleton height="360px"></app-skeleton>
              </div>
            </section>
          } @else if (recoError()) {
            <section class="reco-section">
              <h2 class="reco-title">You might also like</h2>
              <p>Couldn’t load recommendations.</p>
              @if (product(); as p) {
                <button type="button" (click)="loadRecommendations(p.id)">Retry</button>
              }
            </section>
          } @else {
            <section class="reco-section">
              <h2 class="reco-title">Similar products</h2>
              @if (similarProducts().length > 0) {
                <div class="reco-grid">
                  @for (p of similarProducts(); track p.id) {
                    <app-product-card [product]="p"></app-product-card>
                  }
                </div>
              } @else {
                <p>No similar products available yet.</p>
              }
            </section>

            <section class="reco-section">
              <h2 class="reco-title">Frequently bought together</h2>
              @if (boughtTogether().length > 0) {
                <div class="reco-grid">
                  @for (p of boughtTogether(); track p.id) {
                    <app-product-card [product]="p"></app-product-card>
                  }
                </div>
              } @else {
                <p>No frequently bought together data yet.</p>
              }
            </section>
          }
        }
      </div>
    </main>
  `,
  styles: [
    `
      .back {
        display: inline-block;
        margin-bottom: var(--qc-space-8);
        color: var(--qc-primary);
        font-weight: 600;
      }
      .back:hover {
        color: var(--qc-primary-700);
      }
      .detail-grid {
        display: grid;
        gap: var(--qc-space-10);
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
        align-items: start;
      }
      .product-gallery {
        display: flex;
        flex-direction: column;
        gap: var(--qc-space-4);
        width: 100%;
      }
      .main-image-container {
        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1;
        border-radius: var(--qc-radius-xl);
        border: 1px solid var(--qc-border);
        overflow: hidden;
        box-shadow: var(--qc-shadow);
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--qc-surface-solid);
      }
      .main-image-container app-product-image {
        --product-image-monogram-size: clamp(2.5rem, 8vw, 5rem);
      }
      .nav {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        background: rgba(0, 0, 0, 0.5);
        color: #fff;
        border: none;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        cursor: pointer;
        font-size: 24px;
        line-height: 1;
        z-index: 2;
      }
      .nav.prev {
        left: 8px;
      }
      .nav.next {
        right: 8px;
      }
      .counter {
        position: absolute;
        bottom: 8px;
        right: 8px;
        background: rgba(0, 0, 0, 0.6);
        color: #fff;
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 12px;
        z-index: 2;
      }
      .thumbnail-strip {
        display: flex;
        gap: var(--qc-space-2);
        overflow-x: auto;
        flex-wrap: nowrap;
        padding-bottom: var(--qc-space-1);
      }
      .thumb {
        width: 70px;
        height: 70px;
        border: 2px solid var(--qc-border);
        border-radius: var(--qc-radius-md);
        padding: 0;
        overflow: hidden;
        background: var(--qc-surface-solid);
        flex-shrink: 0;
        cursor: pointer;
      }
      .thumb.active {
        border-color: var(--qc-primary);
      }
      .thumb app-product-image {
        --product-image-monogram-size: 1.1rem;
      }
      .info {
        display: flex;
        flex-direction: column;
        gap: var(--qc-space-5);
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: var(--qc-space-3);
      }
      .title {
        font-size: clamp(2rem, 4vw, 3rem);
        letter-spacing: -0.02em;
      }
      .description {
        color: var(--qc-text-muted);
      }
      .description-block { display: flex; flex-direction: column; gap: 0.5rem; }
      .rich-description {
        --desc-lines: 5;
        --desc-line-height: 1.7;
        line-height: var(--desc-line-height);
        overflow-wrap: anywhere;
      }
      .rich-description.collapsed {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: var(--desc-lines);
        overflow: hidden;
      }
      .rich-description :where(p, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, pre) { margin: 0 0 0.75rem; }
      .rich-description :where(*:last-child) { margin-bottom: 0; }
      .rich-description :where(ul, ol) { padding-left: 1.25rem; }
      .rich-description :where(a) { color: var(--qc-primary); text-decoration: underline; }
      .rich-description :where(h2) { font-size: 1.25rem; color: var(--qc-heading); }
      .rich-description :where(h3) { font-size: 1.1rem; color: var(--qc-heading); }
      .read-more-btn {
        align-self: flex-start;
        padding: 0;
        border: 0;
        background: none;
        color: var(--qc-primary);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .read-more-btn:hover { color: var(--qc-primary-700); text-decoration: underline; }
      .read-more-btn:focus-visible { outline: 2px solid var(--qc-primary); outline-offset: 2px; border-radius: 4px; }
      .price {
        font-family: 'Space Grotesk', 'Inter', sans-serif;
        font-size: 2rem;
        font-weight: 700;
        color: var(--qc-heading);
      }
      .stock {
        color: var(--qc-success);
      }
      .stock.out {
        color: var(--qc-warning);
      }
      .purchase {
        max-width: 10rem;
      }
      .qty {
        text-align: center;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--qc-space-4);
      }
      .specs {
        margin-top: var(--qc-space-4);
        border-top: 1px solid var(--qc-border-subtle);
        padding-top: var(--qc-space-6);
      }
      .specs-title {
        font-size: 1.2rem;
        margin-bottom: var(--qc-space-4);
      }
      .specs dl {
        display: flex;
        flex-direction: column;
      }
      .specs dl > div {
        display: flex;
        justify-content: space-between;
        gap: var(--qc-space-4);
        padding: var(--qc-space-3) 0;
        border-bottom: 1px solid var(--qc-border-subtle);
      }
      .specs dt {
        color: var(--qc-text-muted);
      }
      .specs dd {
        text-align: right;
      }
      .reco-section { margin-top: var(--qc-space-12); }
      .reco-title { font-size: 1.5rem; margin: 0 0 var(--qc-space-5); color: var(--qc-text); }
      .reco-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--qc-space-5); }
    `,
  ],
})
export class ProductDetailPage implements OnInit {
  private readonly api = inject(CatalogApi);
  private readonly recommendationsApi = inject(RecommendationApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);
  private readonly cart = inject(CartStore);
  private readonly notify = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private resizeObserver?: ResizeObserver;

  readonly product = signal<ProductWithCategories | null>(null);
  readonly loading = signal(false);
  readonly adding = signal(false);
  readonly notFound = signal(false);
  readonly error = signal(false);
  readonly quantity = signal(1);
  readonly descriptionExpanded = signal(false);
  readonly descriptionOverflows = signal(false);
  private readonly descriptionEl = viewChild<ElementRef<HTMLElement>>('desc');
  private lastDescriptionCheck = '';
  private observedDescriptionEl?: HTMLElement;

  readonly stockUnavailable = computed(() => {
    const p = this.product();
    return (
      Boolean(p?.stock_unavailable) ||
      p?.stock_quantity === null ||
      p?.stock_quantity === undefined
    );
  });
  readonly inStock = computed(() => {
    const p = this.product();
    return (
      !!p &&
      p.status === 'ACTIVE' &&
      !this.stockUnavailable() &&
      (p.stock_quantity ?? 0) > 0
    );
  });
  readonly maxQty = computed(() => Math.max(1, this.product()?.stock_quantity ?? 1));
  readonly price = computed(() => {
    const p = this.product();
    return p ? formatCurrency(p.price) : '';
  });
  readonly statusLabel = computed(() => {
    const p = this.product();
    return p ? productAvailabilityLabel(p) : '';
  });
  readonly statusClass = computed(() => {
    const p = this.product();
    return p ? toneClass(productAvailabilityTone(p)) : 'badge';
  });

  private readonly apiBaseUrl = inject(API_BASE_URL);

  readonly images = computed<ProductImageRecord[]>(() => sortProductImages(this.product()?.images));

  readonly activeImageIndex = signal(0);
  readonly similarProducts = signal<import("../../../core/models/product").Product[]>([]);
  readonly boughtTogether = signal<import("../../../core/models/product").Product[]>([]);
  readonly recoLoading = signal(false);
  readonly recoError = signal(false);

  readonly activeImage = computed<ProductImageRecord | null>(() => {
    const imgs = this.images();
    if (!imgs.length) {
      return null;
    }
    const idx = Math.min(Math.max(this.activeImageIndex(), 0), imgs.length - 1);
    return imgs[idx] ?? null;
  });

  readonly currentImageUrl = computed(() =>
    resolveProductImageUrl(this.activeImage()?.url, this.apiBaseUrl),
  );

  readonly currentImageAlt = computed(() =>
    productImageAlt(this.activeImage(), this.product()?.name ?? ''),
  );

  thumbnailUrl(url: string): string | null {
    return resolveProductImageUrl(url, this.apiBaseUrl);
  }

  imageAlt(image: ProductImageRecord, index: number): string {
    return productImageAlt(image, `${this.product()?.name ?? 'Product'} image ${index + 1}`);
  }

  nextImage() {
    const imgs = this.images();
    if (imgs.length <= 1) return;
    this.activeImageIndex.update((i) => (i + 1) % imgs.length);
  }

  prevImage() {
    const imgs = this.images();
    if (imgs.length <= 1) return;
    this.activeImageIndex.update((i) => (i - 1 + imgs.length) % imgs.length);
  }

  goToImage(i: number) {
    const imgs = this.images();
    if (i < 0 || i >= imgs.length) return;
    this.activeImageIndex.set(i);
  }

  onImageSwipeStart(event: TouchEvent) {
    (event.currentTarget as HTMLElement).dataset['swipeX'] = String(event.touches[0].clientX);
  }

  onImageSwipeEnd(event: TouchEvent) {
    const el = event.currentTarget as HTMLElement;
    const startX = Number(el.dataset['swipeX'] || '0');
    const endX = event.changedTouches[0].clientX;
    const delta = endX - startX;
    if (Math.abs(delta) > 50) {
      if (delta < 0) {
        this.nextImage();
      } else {
        this.prevImage();
      }
    }
    delete el.dataset['swipeX'];
  }

  constructor() {
    effect(() => {
      const el = this.descriptionEl()?.nativeElement;
      this.product();
      this.descriptionExpanded();
      if (!el) return;
      this.syncDescriptionObserver();
      queueMicrotask(() => this.checkDescriptionOverflow());
    });
  }

  ngOnInit() {
    this.load();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.lastDescriptionCheck = '';
        this.checkDescriptionOverflow();
      });
      this.destroyRef.onDestroy(() => this.resizeObserver?.disconnect());
    }
  }

  toggleDescription(): void {
    this.descriptionExpanded.update((v) => !v);
  }

  private syncDescriptionObserver(): void {
    const el = this.descriptionEl()?.nativeElement;
    if (!this.resizeObserver || el === this.observedDescriptionEl) return;
    if (this.observedDescriptionEl) this.resizeObserver.unobserve(this.observedDescriptionEl);
    this.observedDescriptionEl = el;
    if (el) this.resizeObserver.observe(el);
  }

  private checkDescriptionOverflow(): void {
    const el = this.descriptionEl()?.nativeElement;
    const content = this.product()?.description ?? '';
    if (!el) return;
    const key = `${content}|${el.clientWidth}|${el.clientHeight}|${el.scrollHeight}|${this.descriptionExpanded()}`;
    if (key === this.lastDescriptionCheck) return;
    this.lastDescriptionCheck = key;

    if (this.descriptionExpanded()) {
      const expandedOverflow = el.scrollHeight > this.collapsedHeight(el) + 1;
      if (expandedOverflow !== this.descriptionOverflows()) this.descriptionOverflows.set(expandedOverflow);
      return;
    }

    const overflows = el.scrollHeight > el.clientHeight + 1;
    if (overflows !== this.descriptionOverflows()) this.descriptionOverflows.set(overflows);
  }

  private collapsedHeight(el: HTMLElement): number {
    const styles = getComputedStyle(el);
    const lineHeight = parseFloat(styles.lineHeight) || parseFloat(styles.fontSize) * 1.7 || 24;
    const lines = parseFloat(styles.getPropertyValue('--desc-lines')) || 5;
    const padding = (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0);
    return lineHeight * lines + padding;
  }

  async load() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.notFound.set(true);
      return;
    }
    this.loading.set(true);
    this.error.set(false);
    this.notFound.set(false);
    this.similarProducts.set([]);
    this.boughtTogether.set([]);
    try {
      const p = await firstValueFrom(this.api.getProduct(id));
      this.product.set(p);
      this.descriptionExpanded.set(false);
      this.descriptionOverflows.set(false);
      this.lastDescriptionCheck = '';
      this.quantity.set((p.stock_quantity ?? 0) > 0 ? 1 : 0);
      this.loadRecommendations(id);
      this.recommendationsApi.trackView(id).subscribe({ error: () => void 0 });
    } catch (e: unknown) {
      if ((e as { status?: number })?.status === 404) {
        this.notFound.set(true);
      } else {
        this.error.set(true);
      }
    } finally {
      this.loading.set(false);
    }
  }

  loadRecommendations(productId: string): void {
    this.recoLoading.set(true);
    this.recoError.set(false);
    forkJoin([
      this.recommendationsApi.getSimilar(productId, 8).pipe(catchError(() => of(null))),
      this.recommendationsApi.getFrequentlyBoughtTogether(productId, 8).pipe(catchError(() => of(null))),
    ]).subscribe({
      next: ([similar, boughtTogether]) => {
        this.similarProducts.set(similar?.items ?? []);
        this.boughtTogether.set(boughtTogether?.items ?? []);
        this.recoError.set(!similar && !boughtTogether);
      },
      error: () => {
        this.similarProducts.set([]);
        this.boughtTogether.set([]);
        this.recoError.set(true);
      },
      complete: () => this.recoLoading.set(false),
    });
  }

  onQty(event: Event) {
    const raw = Number((event.target as HTMLInputElement).value) || 1;
    this.quantity.set(Math.min(this.maxQty(), Math.max(1, raw)));
  }

  async addToCart() {
    const p = this.product();
    if (!p || !this.inStock()) return;
    this.adding.set(true);
    try {
      const qty = this.quantity();
      if (this.auth.isAuthenticated()) {
        await this.cart.hydrate();
        const c = this.cart.cart();
        if (!c) {
          this.notify.showError('Could not reach your cart. Please try again.');
          return;
        }
        await this.cart.addToServer(c.id, p.id, qty);
      } else {
        this.cart.addGuest(p.id, qty, {
          name: p.name,
          sku: p.sku,
          unitPrice: p.price,
          imageUrl: primaryProductImageUrl(p, this.apiBaseUrl) ?? undefined,
        });
      }
      this.notify.showSuccess(`${p.name} added to cart`);
    } catch {
      // error interceptor surfaces the message
    } finally {
      this.adding.set(false);
    }
  }

  async buyNow() {
    const p = this.product();
    if (!p || !this.inStock()) return;
    await this.router.navigate(['/checkout'], {
      queryParams: { productId: p.id, quantity: this.quantity() },
    });
  }
}
