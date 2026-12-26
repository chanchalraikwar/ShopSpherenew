import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-star-rating',
  standalone: true,
  template: `
    <span class="stars" role="img"
      [attr.aria-label]="count > 0 ? safeRating.toFixed(1) + ' out of 5 stars' : 'Not rated yet'">
      @for (n of [1, 2, 3, 4, 5]; track n) {
        <span class="star" aria-hidden="true">☆<span class="fill" [style.width.%]="fill(n)">★</span></span>
      }
    </span>
    <span class="count">{{ count > 0 ? safeRating.toFixed(1) + ' (' + count + ')' : '(0)' }}</span>
  `,
  styles: [`
    :host { display: flex; align-items: center; gap: 5px; margin: 5px 0; }
    .stars { color: #9ca3af; white-space: nowrap; font-size: 16px; line-height: 1.2; }
    .star { position: relative; display: inline-block; }
    .fill { position: absolute; left: 0; top: 0; overflow: hidden; color: #e5a000; }
    .count { font-size: 12px; color: #64748b; }
  `]
})
export class StarRating {
  @Input() rating = 0;
  @Input() count = 0;

  get safeRating(): number {
    return this.count > 0 && Number.isFinite(this.rating)
      ? Math.max(0, Math.min(5, this.rating)) : 0;
  }

  fill(n: number): number {
    return Math.max(0, Math.min(1, this.safeRating - n + 1)) * 100;
  }
}
