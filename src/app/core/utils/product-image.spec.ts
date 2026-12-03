import type { Product, ProductImage as ProductImageRecord } from '../models/product';
import {
  primaryProductImage,
  primaryProductImageUrl,
  productImageAlt,
  resolveProductImageUrl,
  sortProductImages,
} from './product-image';

const image: ProductImageRecord = {
  id: 'img-1',
  productId: 'p1',
  fileName: 'front.png',
  originalName: null,
  mimeType: 'image/png',
  fileSize: 100,
  altText: 'Front view',
  position: 2,
  url: '/api/v1/products/images/front.png',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('product image utils', () => {
  it('sorts images by position without mutating the input', () => {
    const second = { ...image, id: 'img-2', position: 0 };
    const input = [image, second];

    expect(sortProductImages(input).map((i) => i.id)).toEqual(['img-2', 'img-1']);
    expect(input[0].id).toBe('img-1');
  });

  it('resolves relative image URLs against the API base', () => {
    expect(resolveProductImageUrl('/api/v1/products/images/front.png', 'http://test/')).toBe(
      'http://test/api/v1/products/images/front.png',
    );
  });

  it('keeps absolute and data URLs unchanged', () => {
    expect(resolveProductImageUrl('https://cdn.test/front.png', 'http://test')).toBe(
      'https://cdn.test/front.png',
    );
    expect(resolveProductImageUrl('data:image/png;base64,abc', 'http://test')).toBe(
      'data:image/png;base64,abc',
    );
  });

  it('returns null for blank URLs', () => {
    expect(resolveProductImageUrl('  ', 'http://test')).toBeNull();
  });

  it('selects the primary product image and resolves its URL', () => {
    const product = {
      images: [{ ...image, id: 'img-2', position: 0, url: '/primary.png' }, image],
    } as Pick<Product, 'images'>;

    expect(primaryProductImage(product)?.id).toBe('img-2');
    expect(primaryProductImageUrl(product, 'http://test')).toBe('http://test/primary.png');
  });

  it('uses the image caption before the product-name fallback', () => {
    expect(productImageAlt(image, 'Quantum Drive')).toBe('Front view');
    expect(productImageAlt({ ...image, altText: '   ' }, 'Quantum Drive')).toBe('Quantum Drive');
  });
});
