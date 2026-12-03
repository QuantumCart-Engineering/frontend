import type { Product, ProductImage } from '../models/product';

export function sortProductImages(images?: readonly ProductImage[] | null): ProductImage[] {
  return [...(images ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

export function resolveProductImageUrl(
  url: string | null | undefined,
  baseUrl: string,
): string | null {
  const value = url?.trim();
  if (!value) {
    return null;
  }
  if (/^(?:https?:)?\/\//i.test(value) || /^(?:data|blob):/i.test(value)) {
    return value;
  }
  const base = baseUrl.replace(/\/+$/, '');
  const path = value.replace(/^\/+/, '');
  return base ? `${base}/${path}` : `/${path}`;
}

export function primaryProductImage(
  product: Pick<Product, 'images'> | null | undefined,
): ProductImage | null {
  return sortProductImages(product?.images)[0] ?? null;
}

export function primaryProductImageUrl(
  product: Pick<Product, 'images'> | null | undefined,
  baseUrl: string,
): string | null {
  return resolveProductImageUrl(primaryProductImage(product)?.url, baseUrl);
}

export function productImageAlt(image: ProductImage | null | undefined, fallback: string): string {
  return image?.altText?.trim() || fallback;
}
