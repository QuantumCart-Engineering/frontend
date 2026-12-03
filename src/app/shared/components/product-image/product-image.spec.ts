import { TestBed } from '@angular/core/testing';
import { ProductImage } from './product-image';

describe('ProductImage', () => {
  const create = (url: string | null, name = 'Quantum Drive') => {
    const fixture = TestBed.createComponent(ProductImage);
    fixture.componentRef.setInput('url', url);
    fixture.componentRef.setInput('name', name);
    fixture.componentRef.setInput('alt', name);
    fixture.detectChanges();
    return fixture;
  };

  it('renders the product image when a URL is available', () => {
    const fixture = create('http://test/image.png');
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;

    expect(img).toBeTruthy();
    expect(img.getAttribute('src')).toBe('http://test/image.png');
    expect(img.getAttribute('alt')).toBe('Quantum Drive');
  });

  it('shows the monogram fallback when no URL is available', () => {
    const fixture = create(null);
    const fallback = fixture.nativeElement.querySelector('.fallback') as HTMLElement;

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fallback?.textContent?.trim()).toBe('QD');
  });

  it('falls back to the monogram when an image fails to load', () => {
    const fixture = create('http://test/missing.png');
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;

    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.monogram')?.textContent?.trim()).toBe('QD');
  });

  it('retries when the image URL changes', () => {
    const fixture = create('http://test/missing.png');
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    fixture.componentRef.setInput('url', 'http://test/working.png');
    fixture.detectChanges();

    const next = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(next.getAttribute('src')).toBe('http://test/working.png');
  });
});
