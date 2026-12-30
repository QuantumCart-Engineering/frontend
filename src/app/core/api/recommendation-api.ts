import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/app-config';
import type { Product } from '../models/product';

export interface RecommendationListResponse<T> {
  success: boolean;
  data: T;
}

export interface RecommendationSection {
  items: Product[];
  algorithm?: string;
  personalized?: boolean;
  windowDays?: number;
  productId?: string;
}

@Injectable({ providedIn: 'root' })
export class RecommendationApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private anonId(): string {
    const key = 'qc_anon_id';
    let v = localStorage.getItem(key);
    if (!v) {
      v = `anon_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem(key, v);
    }
    return v;
  }

  trackView(productId: string): Observable<void> {
    const body = { productId, anonymousId: this.anonId() };
    return this.http
      .post<RecommendationListResponse<unknown>>(`${this.baseUrl}/api/v1/recommendations/track-view`, body)
      .pipe(map(() => void 0));
  }

  getPersonalized(limit = 10): Observable<RecommendationSection> {
    const params = new HttpParams().set('limit', limit);
    return this.http
      .get<RecommendationListResponse<RecommendationSection>>(`${this.baseUrl}/api/v1/recommendations/personalized`, { params })
      .pipe(map((r) => r.data));
  }

  getSimilar(productId: string, limit = 8): Observable<RecommendationSection> {
    const params = new HttpParams().set('limit', limit);
    return this.http
      .get<RecommendationListResponse<RecommendationSection>>(`${this.baseUrl}/api/v1/recommendations/similar/${productId}`, { params })
      .pipe(map((r) => r.data));
  }

  getFrequentlyBoughtTogether(productId: string, limit = 8): Observable<RecommendationSection> {
    const params = new HttpParams().set('limit', limit);
    return this.http
      .get<RecommendationListResponse<RecommendationSection>>(`${this.baseUrl}/api/v1/recommendations/frequently-bought-together/${productId}`, { params })
      .pipe(map((r) => r.data));
  }

  getTrending(limit = 10, days = 30): Observable<RecommendationSection> {
    const params = new HttpParams().set('limit', limit).set('days', days);
    return this.http
      .get<RecommendationListResponse<RecommendationSection>>(`${this.baseUrl}/api/v1/recommendations/trending`, { params })
      .pipe(map((r) => r.data));
  }

  getBestSellers(limit = 10): Observable<RecommendationSection> {
    const params = new HttpParams().set('limit', limit);
    return this.http
      .get<RecommendationListResponse<RecommendationSection>>(`${this.baseUrl}/api/v1/recommendations/best-sellers`, { params })
      .pipe(map((r) => r.data));
  }

  getRecentlyViewed(limit = 10): Observable<Product[]> {
    const params = new HttpParams().set('limit', limit).set('anonymousId', this.anonId());
    return this.http
      .get<RecommendationListResponse<{ items: Product[] }>>(`${this.baseUrl}/api/v1/recommendations/recently-viewed`, { params })
      .pipe(map((r) => r.data?.items ?? []));
  }
}
