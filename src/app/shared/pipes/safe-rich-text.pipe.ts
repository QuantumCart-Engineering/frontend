import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import DOMPurify from 'dompurify';

@Pipe({
  name: 'safeRichText',
  standalone: true,
})
export class SafeRichTextPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(value: string | null | undefined): SafeHtml {
    if (!value) return '';
    const raw = value.trim();
    if (!raw) return '';

    // Backward compatibility: plain text (legacy) gets escaped + line breaks.
    const looksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(raw);
    const html = looksLikeHtml ? raw : this.plainTextToHtml(raw);

    const clean = DOMPurify.sanitize(html, {
      ALLOWED_TAGS: ['p','br','strong','b','em','i','u','s','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','pre','code','a','span','div'],
      ALLOWED_ATTR: ['href','target','rel','style'],
      ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    });

    // Ensure links are safe
    const container = document.createElement('div');
    container.innerHTML = clean;
    container.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href') ?? '';
      if (!/^(https?:|mailto:)/i.test(href)) a.removeAttribute('href');
      if (a.getAttribute('href')?.startsWith('http')) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
    });

    return this.sanitizer.bypassSecurityTrustHtml(container.innerHTML);
  }

  private plainTextToHtml(text: string): string {
    const esc = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    return `<p>${esc.replace(/\n/g, '<br>')}</p>`;
  }
}
