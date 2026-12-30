import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, firstValueFrom, of } from 'rxjs';
import { CatalogApi } from '../../../core/api/catalog-api';
import { RecommendationApi } from '../../../core/api/recommendation-api';
import { Category, Product } from '../../../core/models/product';
import { ProductCard } from '../../../shared/components/product-card/product-card';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { ProductImage } from '../../../shared/components/product-image/product-image';
import { formatCurrency } from '../../../core/utils/money';
import { primaryProductImageUrl } from '../../../core/utils/product-image';
import { API_BASE_URL } from '../../../core/config/app-config';

interface PromoBanner {
  category: Category;
  eyebrow: string;
  title: string;
  text: string;
  tone: 'lavender' | 'cyan';
}

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, ProductCard, ProductImage, Skeleton, EmptyState, ErrorState],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
})
export class HomePage implements OnInit {
  private readonly api = inject(CatalogApi);
  private readonly recommendations = inject(RecommendationApi);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  private readonly preferredDepartments = [
    'mobiles',
    'laptops',
    'audio',
    'accessories',
    'wearables',
    'cameras',
    'gaming',
    'smart-home',
  ];

  readonly products = signal<Product[]>([]);
  readonly collection = signal<Product[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly categoriesLoading = signal(false);
  readonly categoriesError = signal(false);
  readonly collectionLoading = signal(false);
  readonly skeletons = [1, 2, 3, 4];
  readonly trending = signal<Product[]>([]);
  readonly forYou = signal<Product[]>([]);
  readonly recentlyViewed = signal<Product[]>([]);
  readonly recoLoading = signal(false);
  readonly recoError = signal(false);
  readonly hasRecommendations = computed(
    () =>
      this.trending().length > 0 ||
      this.forYou().length > 0 ||
      this.recentlyViewed().length > 0,
  );

  readonly heroProduct = computed(() => this.products()[0] ?? null);

  readonly departmentBySlug = computed<Map<string, Category>>(() => {
    const all = this.categories().filter((c) => c.status === 'ACTIVE');
    return new Map(all.map((c) => [c.slug, c]));
  });

  readonly departments = computed<Category[]>(() => {
    const all = this.categories().filter((c) => c.status === 'ACTIVE');
    const bySlug = new Map(all.map((c) => [c.slug, c]));
    const preferred = this.preferredDepartments
      .map((slug) => bySlug.get(slug))
      .filter((c): c is Category => !!c);
    return (preferred.length >= 4 ? preferred : all).slice(0, 8);
  });

  readonly promoBanners = computed<PromoBanner[]>(() => {
    const bySlug = this.departmentBySlug();
    const defs: Omit<PromoBanner, 'category'>[] = [
      {
        eyebrow: 'Computing',
        title: 'Laptops for work and play',
        text: 'Ultrabooks, creator notebooks and everyday machines.',
        tone: 'lavender',
      },
      {
        eyebrow: 'Audio',
        title: 'Sound that surrounds you',
        text: 'Headphones, earbuds and speakers with rich, clear audio.',
        tone: 'cyan',
      },
    ];
    return defs
      .map((def) => {
        const category = bySlug.get(def.tone === 'lavender' ? 'laptops' : 'audio');
        return category ? { ...def, category } : null;
      })
      .filter((b): b is PromoBanner => !!b);
  });

  readonly collectionCategory = computed<Category | null>(
    () => this.departmentBySlug().get('mobiles') ?? null,
  );

  ngOnInit() {
    this.loadProducts();
    this.loadCategories();
    this.loadRecommendations();
  }

  loadRecommendations() {
    this.recoLoading.set(true);
    this.recoError.set(false);
    forkJoin([
      this.recommendations.getTrending(8).pipe(catchError(() => of(null))),
      this.recommendations.getPersonalized(8).pipe(catchError(() => of(null))),
      this.recommendations.getRecentlyViewed(8).pipe(catchError(() => of(null))),
    ]).subscribe({
      next: ([trending, forYou, recentlyViewed]) => {
        this.trending.set(trending?.items ?? []);
        this.forYou.set(forYou?.items ?? []);
        this.recentlyViewed.set(recentlyViewed ?? []);
        this.recoError.set(!trending && !forYou && !recentlyViewed);
      },
      error: () => {
        this.trending.set([]);
        this.forYou.set([]);
        this.recentlyViewed.set([]);
        this.recoError.set(true);
      },
      complete: () => this.recoLoading.set(false),
    });
  }

  async loadProducts() {
    this.loading.set(true);
    this.error.set(false);
    try {
      const res = await firstValueFrom(this.api.listProducts({ limit: 8 }));
      this.products.set(res.data);
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  async loadCategories() {
    this.categoriesLoading.set(true);
    this.categoriesError.set(false);
    try {
      this.categories.set(await firstValueFrom(this.api.listCategories()));
      const mobiles = this.collectionCategory();
      if (mobiles) {
        this.loadCollection(mobiles.id);
      }
    } catch {
      this.categoriesError.set(true);
    } finally {
      this.categoriesLoading.set(false);
    }
  }

  async loadCollection(categoryId: string) {
    this.collectionLoading.set(true);
    try {
      const res = await firstValueFrom(this.api.listProducts({ categoryId, limit: 4 }));
      this.collection.set(res.data);
    } catch {
      this.collection.set([]);
    } finally {
      this.collectionLoading.set(false);
    }
  }

  money(value: number) {
    return formatCurrency(value);
  }

  imageUrl(product: Product): string | null {
    return primaryProductImageUrl(product, this.apiBaseUrl);
  }
}
