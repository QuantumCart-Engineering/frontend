import { Component, Input, OnChanges, SimpleChanges, signal } from '@angular/core';
import { initials, productPlaceholder } from '../../../core/utils/placeholder';

@Component({
  selector: 'app-product-image',
  standalone: true,
  template: `
    @if (url && !failed()) {
      <img
        [src]="url"
        [alt]="alt"
        [style.object-fit]="fit"
        [attr.loading]="eager ? 'eager' : 'lazy'"
        [attr.fetchpriority]="eager ? 'high' : null"
        decoding="async"
        (error)="failed.set(true)"
      />
    } @else {
      <span class="fallback" [style.background]="fallbackBackground" aria-hidden="true">
        <span class="monogram">{{ monogram }}</span>
      </span>
    }
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
      }
      img {
        display: block;
        width: 100%;
        height: 100%;
        background: var(--qc-surface-solid);
      }
      .fallback {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
      }
      .monogram {
        font-family: 'Space Grotesk', 'Inter', sans-serif;
        font-weight: 700;
        font-size: var(--product-image-monogram-size, 2.1rem);
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: var(--qc-heading);
        opacity: 0.32;
      }
    `,
  ],
})
export class ProductImage implements OnChanges {
  @Input() url: string | null = null;
  @Input() alt = '';
  @Input() name = '';
  @Input() seed = '';
  @Input() fit: 'contain' | 'cover' = 'contain';
  @Input() eager = false;

  readonly failed = signal(false);

  get fallbackBackground(): string {
    return productPlaceholder(this.seed || this.name);
  }

  get monogram(): string {
    return initials(this.name);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['url']) {
      this.failed.set(false);
    }
  }
}
